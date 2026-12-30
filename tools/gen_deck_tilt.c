/*
 * A showdown between two hands when the deck is not even.  The cards players folded are few aces and many
 * low cards, so the board that comes is rich in high cards; a hand's equity against another moves with it
 * (with seven players out, 8-7 is worth three points less against a wide all-in, ace-king two more).
 * For every pair of hand classes (h, v) and each of a few tilts of the deck, this deals boards and gives
 * h's equity when a board counts by the product of its cards' weights, less h's equity with an even deck:
 * a tilt is 13 numbers, the log of the weight of a card of each rank (ace first).
 *
 *   gcc -O3 -march=native -fopenmp -o gen_deck_tilt tools/gen_deck_tilt.c -lm
 *   ./gen_deck_tilt 200000 tilts.txt tilt.bin     # samples a pair; tilts.txt: a count, then 13 numbers a tilt
 *                                                 # -> count * 169 * 169 float32 (three minutes on four processors)
 *
 * tools/build_hyper_deck.js writes tilts.txt and makes guide/hyper/deck.js of tilt.bin.
 */
#include <math.h>
#include <omp.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int8_t straight_hi[8192];
static uint16_t top1[8192], top2[8192], top3[8192], top5[8192];
static uint16_t topn(int mask, int n) {
    uint16_t out = 0;
    for (int r = 12; r >= 0 && n > 0; r--) if (mask & (1 << r)) { out |= (uint16_t)(1 << r); n--; }
    return out;
}
static void init_tables(void) {
    for (int m = 0; m < 8192; m++) {
        int hi = -1;
        for (int top = 12; top >= 4; top--) { int need = 0x1F << (top - 4); if ((m & need) == need) { hi = top; break; } }
        if (hi < 0 && (m & 0x100F) == 0x100F) hi = 3;
        straight_hi[m] = (int8_t)hi;
        top1[m] = topn(m, 1); top2[m] = topn(m, 2); top3[m] = topn(m, 3); top5[m] = topn(m, 5);
    }
}
/* card = rank*4 + suit, rank 0 = deuce ... 12 = ace (the evaluator of tools/aof_solver.c) */
static inline int eval7(const int *c) {
    int sm[4] = {0, 0, 0, 0}, cnt[13] = {0};
    for (int i = 0; i < 7; i++) { int r = c[i] >> 2, s = c[i] & 3; sm[s] |= 1 << r; cnt[r]++; }
    int rm = sm[0] | sm[1] | sm[2] | sm[3];
    for (int s = 0; s < 4; s++) if (__builtin_popcount(sm[s]) >= 5) {
        int st = straight_hi[sm[s]];
        if (st >= 0) return (8 << 24) | st;
        return (5 << 24) | top5[sm[s]];
    }
    int quad = -1, trips[2], ntr = 0, pairs[3], np = 0;
    for (int r = 12; r >= 0; r--) {
        if (cnt[r] == 4) quad = r;
        else if (cnt[r] == 3) trips[ntr++] = r;
        else if (cnt[r] == 2) pairs[np++] = r;
    }
    if (quad >= 0) return (7 << 24) | (quad << 13) | top1[rm & ~(1 << quad)];
    if (ntr >= 1 && (ntr >= 2 || np >= 1)) {
        int p = -1;
        if (ntr >= 2) p = trips[1];
        if (np >= 1 && pairs[0] > p) p = pairs[0];
        return (6 << 24) | (trips[0] << 4) | p;
    }
    int st = straight_hi[rm];
    if (st >= 0) return (4 << 24) | st;
    if (ntr == 1) return (3 << 24) | (trips[0] << 13) | top2[rm & ~(1 << trips[0])];
    if (np >= 2) return (2 << 24) | (pairs[0] << 17) | (pairs[1] << 13) | top1[rm & ~(1 << pairs[0]) & ~(1 << pairs[1])];
    if (np == 1) return (1 << 24) | (pairs[0] << 13) | top3[rm & ~(1 << pairs[0])];
    return top5[rm];
}

static int combos[169][12][2], ncombo[169];
static void init_combos(void) {
    for (int c = 0; c < 169; c++) {
        int row = c / 13, col = c % 13, nc = 0;
        int hi = 12 - (row < col ? row : col), lo = 12 - (row < col ? col : row);
        if (row == col) { for (int a = 0; a < 4; a++) for (int b = a + 1; b < 4; b++) { combos[c][nc][0] = hi * 4 + a; combos[c][nc][1] = hi * 4 + b; nc++; } }
        else if (row < col) { for (int a = 0; a < 4; a++) { combos[c][nc][0] = hi * 4 + a; combos[c][nc][1] = lo * 4 + a; nc++; } }
        else { for (int a = 0; a < 4; a++) for (int b = 0; b < 4; b++) if (a != b) { combos[c][nc][0] = hi * 4 + a; combos[c][nc][1] = lo * 4 + b; nc++; } }
        ncombo[c] = nc;
    }
}
static inline uint64_t rng_next(uint64_t *s) { uint64_t x = *s; x ^= x << 13; x ^= x >> 7; x ^= x << 17; return *s = x; }
#define MAXT 8
int main(int argc, char **argv) {
    if (argc < 4) { fprintf(stderr, "usage: %s samples tilts.txt out.bin\n", argv[0]); return 2; }
    long samples = atol(argv[1]);
    FILE *tf = fopen(argv[2], "r");
    int nt = 0;
    static double wt[MAXT][13];
    if (!tf || fscanf(tf, "%d", &nt) != 1 || nt < 1 || nt > MAXT) { fprintf(stderr, "cannot read %s\n", argv[2]); return 2; }
    for (int q = 0; q < nt; q++) for (int r = 0; r < 13; r++) { double l; if (fscanf(tf, "%lf", &l) != 1) { fprintf(stderr, "%s is short\n", argv[2]); return 2; } wt[q][r] = exp(l); }
    fclose(tf);
    init_tables(); init_combos();
    float *out = calloc((size_t)nt * 169 * 169, sizeof(float));
    #pragma omp parallel for schedule(dynamic, 1)
    for (int h = 0; h < 169; h++) {
        uint64_t s = 0x9E3779B97F4A7C15ULL ^ ((uint64_t)(h + 1) * 0xD1B54A32D192ED03ULL);
        for (int v = h + 1; v < 169; v++) {
            int pa[144], pb[144], np = 0;
            for (int a = 0; a < ncombo[h]; a++) for (int b = 0; b < ncombo[v]; b++) {
                int *x = combos[h][a], *y = combos[v][b];
                if (x[0] == y[0] || x[0] == y[1] || x[1] == y[0] || x[1] == y[1]) continue;
                pa[np] = a; pb[np] = b; np++;
            }
            if (!np) continue;
            double sw = 0, tw[MAXT] = {0}, tn[MAXT] = {0};
            for (long t = 0; t < samples; t++) {
                int q = (int)(rng_next(&s) % (uint64_t)np);
                int *x = combos[h][pa[q]], *y = combos[v][pb[q]];
                int rest[52], nr = 0;
                for (int c = 0; c < 52; c++) if (c != x[0] && c != x[1] && c != y[0] && c != y[1]) rest[nr++] = c;
                for (int i = 0; i < 5; i++) { int j = i + (int)(rng_next(&s) % (uint64_t)(nr - i)); int tmp = rest[i]; rest[i] = rest[j]; rest[j] = tmp; }
                int h1[7] = {x[0], x[1], rest[0], rest[1], rest[2], rest[3], rest[4]};
                int h2[7] = {y[0], y[1], rest[0], rest[1], rest[2], rest[3], rest[4]};
                int e1 = eval7(h1), e2 = eval7(h2);
                double w = e1 > e2 ? 1.0 : e1 == e2 ? 0.5 : 0.0;
                sw += w;
                for (int k = 0; k < nt; k++) {
                    double g = 1;
                    for (int i = 0; i < 5; i++) g *= wt[k][12 - (rest[i] >> 2)];
                    tw[k] += g * w; tn[k] += g;
                }
            }
            for (int k = 0; k < nt; k++) {
                double d = tw[k] / tn[k] - sw / samples;
                out[((size_t)k * 169 + h) * 169 + v] = (float)d; out[((size_t)k * 169 + v) * 169 + h] = (float)-d;
            }
        }
    }
    FILE *f = fopen(argv[3], "wb");
    if (!f) { fprintf(stderr, "cannot write %s\n", argv[3]); return 2; }
    fwrite(out, sizeof(float), (size_t)nt * 169 * 169, f);
    fclose(f);
    return 0;
}
