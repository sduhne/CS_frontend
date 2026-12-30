/* Menlo Chess: the bots think here, off the page, so that the board stays alive meanwhile.
   The page sends the game as its list of moves and the level's limits; the answer is one move. */
importScripts('engine.js?v=1');
var game = Chess4.create();
onmessage = function (e) {
  var d = e.data, r;
  if (!game.replay(d.actions)) { postMessage({ id: d.id, error: 'the list of moves does not play' }); return; }
  r = game.think(d.cfg);
  postMessage({ id: d.id, move: r.move, depth: r.depth, nodes: r.nodes, ms: r.ms, score: r.score });
};
