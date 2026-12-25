// Online battles: two phones talking directly over WebRTC. PeerJS's free public server only
// introduces them, using the room code. Nobody has an account and no name is sent; as with any
// direct connection, each phone learns the other's network address.
// The public server is a shared community service with no guarantees. To run your own (npm i -g peer),
// set globalThis.PEER_SERVER = { host, port, path, secure } before the game loads.
const PREFIX = 'high-tide-grudge-1-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PING = 3000, LOST = 20000;

export const cleanCode = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (n) => LETTERS[n % LETTERS.length]).join('');

let loading;
const library = () => loading ??= new Promise((done, no) => {
  const s = document.createElement('script');
  s.src = 'js/vendor/peerjs.min.js';
  s.onload = () => done(globalThis.Peer); s.onerror = () => { loading = null; no(new Error('offline')); };
  document.head.append(s);
});

const WHY = {
  'peer-unavailable': 'No room with that code. Check it with your friend.',
  'browser-incompatible': 'This browser cannot play online.',
  network: 'Could not reach the matchmaking server. Check your connection.',
  'server-error': 'The matchmaking server is not answering. Try again in a minute.',
};

/**
 * Open a room (code null) or join one. on: { code(text), open(), message(data), lost(reason) }.
 * lost is called at most once, for any failure. Returns { send, close }.
 */
export function connect(code, on) {
  let peer, link, timer, heard, over = false;
  const close = () => { over = true; clearInterval(timer); link?.close(); peer?.destroy(); };
  const fail = (why) => { if (over) return; close(); on.lost(why); };
  const use = (l) => {
    link = l;
    link.on('open', () => {
      heard = Date.now();
      timer = setInterval(() => {
        link.send({ t: 'ping' });
        if (Date.now() - heard > LOST) fail('The other player lost their connection.');
      }, PING);
      on.open();
    });
    link.on('data', (m) => { heard = Date.now(); if (!over && m && typeof m === 'object' && m.t !== 'ping') on.message(m); });
    link.on('close', () => fail('The other player left.'));
    link.on('error', () => fail('The connection broke.'));
  };
  const start = (Peer, tries) => {
    const mine = code ? null : newCode();
    peer = mine ? new Peer(PREFIX + mine, globalThis.PEER_SERVER) : new Peer(globalThis.PEER_SERVER);
    peer.on('open', () => {
      if (over) return;
      if (mine) return on.code(mine);
      use(peer.connect(PREFIX + code, { reliable: true, serialization: 'json' }));
      setTimeout(() => { if (!link?.open) fail('Could not connect to that phone. Some mobile networks block direct play: try Wi-Fi.'); }, 15000);
    });
    peer.on('connection', (l) => { if (link) l.on('open', () => l.close()); else use(l); });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && tries) { peer.destroy(); return start(Peer, tries - 1); }
      if (link?.open) return; // the phones no longer need the server
      fail(WHY[e.type] || 'Could not connect. Try again.');
    });
  };
  addEventListener('pagehide', close, { once: true }); // tell the other phone at once when this one goes
  library().then((Peer) => { if (!over) start(Peer, 3); }, () => fail(WHY.network));
  return { send: (m) => { if (!over && link?.open) link.send(m); }, close };
}
