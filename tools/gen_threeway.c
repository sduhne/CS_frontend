/*
 * Three hands all-in: how often each wins.  For every hand class h and every pair of classes (a, b), the
 * share of the pot h wins at a showdown against one hand of a and one of b (a tie counts as its share),
 * from dealt cards.  The page's solver (guide/six/engine.js) is set against these for its pots of three
 * (tools/build_spin6_data.py makes its table from them).
 *
 *   gcc -O3 -march=native -fopenmp -o gen_threeway tools/gen_threeway.c
 *   ./gen_threeway 1000 three.bin        # samples for each triple; 169^3 uint16 shares, then 169^3 uint16 counts
 *
 * The count is the number of ways the three classes can be held at once (0: they cannot, the share is 0).
 */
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

int main(int argc, char **argv) {
    if (argc < 3) { fprintf(stderr, "usage: %s samples out.bin\n", argv[0]); return 2; }
    long samples = atol(argv[1]);
    init_tables(); init_combos();
    size_t cube = (size_t)169 * 169 * 169;
    uint16_t *share = calloc(cube, sizeof(uint16_t)), *count = calloc(cube, sizeof(uint16_t));
    #pragma omp parallel for schedule(dynamic, 1)
    for (int h = 0; h < 169; h++) {
        uint64_t seed = 0x9E3779B97F4A7C15ULL ^ ((uint64_t)(h + 1) * 0xD1B54A32D192ED03ULL);
        for (int a = 0; a < 169; a++) for (int b = a; b < 169; b++) {
            /* the ways to hold the three at once */
            int ways = 0;
            for (int x = 0; x < ncombo[h]; x++) for (int y = 0; y < ncombo[a]; y++) {
                const int *H = combos[h][x], *A = combos[a][y];
                if (H[0] == A[0] || H[0] == A[1] || H[1] == A[0] || H[1] == A[1]) continue;
                for (int z = 0; z < ncombo[b]; z++) {
                    const int *B = combos[b][z];
                    if (B[0] == H[0] || B[0] == H[1] || B[1] == H[0] || B[1] == H[1]) continue;
                    if (B[0] == A[0] || B[0] == A[1] || B[1] == A[0] || B[1] == A[1]) continue;
                    ways++;
                }
            }
            size_t at = ((size_t)h * 169 + a) * 169 + b, at2 = ((size_t)h * 169 + b) * 169 + a;
            count[at] = count[at2] = (uint16_t)ways;
            if (!ways) continue;
            double won = 0.0;
            long done = 0;
            while (done < samples) {
                const int *H = combos[h][rng_next(&seed) % ncombo[h]];
                const int *A = combos[a][rng_next(&seed) % ncombo[a]];
                const int *B = combos[b][rng_next(&seed) % ncombo[b]];
                if (H[0] == A[0] || H[0] == A[1] || H[1] == A[0] || H[1] == A[1]) continue;
                if (B[0] == H[0] || B[0] == H[1] || B[1] == H[0] || B[1] == H[1]) continue;
                if (B[0] == A[0] || B[0] == A[1] || B[1] == A[0] || B[1] == A[1]) continue;
                uint64_t used = (1ULL << H[0]) | (1ULL << H[1]) | (1ULL << A[0]) | (1ULL << A[1]) | (1ULL << B[0]) | (1ULL << B[1]);
                int cards[7], nb = 0;
                while (nb < 5) {
                    int c = (int)(rng_next(&seed) % 52);
                    if (used & (1ULL << c)) continue;
                    used |= 1ULL << c;
                    cards[2 + nb++] = c;
                }
                cards[0] = H[0]; cards[1] = H[1]; int rh = eval7(cards);
                cards[0] = A[0]; cards[1] = A[1]; int ra = eval7(cards);
                cards[0] = B[0]; cards[1] = B[1]; int rb = eval7(cards);
                if (rh > ra && rh > rb) won += 1.0;
                else if (rh >= ra && rh >= rb) won += (rh == ra && rh == rb) ? 1.0 / 3 : 0.5;
                done++;
            }
            double s = won / samples;
            share[at] = share[at2] = (uint16_t)(s * 65535.0 + 0.5);
        }
    }
    FILE *f = fopen(argv[2], "wb");
    if (!f) { fprintf(stderr, "cannot write %s\n", argv[2]); return 2; }
    fwrite(share, sizeof(uint16_t), cube, f);
    fwrite(count, sizeof(uint16_t), cube, f);
    fclose(f);
    return 0;
}
