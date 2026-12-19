// A message relay for when two phones cannot talk directly (many mobile networks block that).
// Both phones connect to free public MQTT brokers over secure websockets (port 443-style, passes almost any
// network) and exchange small JSON messages on a topic made from the room code. Every message goes to all
// brokers that answer, and the receiver drops copies, so one broker being down does not matter.
// Only game messages and chat go this way; nothing private is sent (nickname, words, chat text).
import mqtt from 'mqtt/dist/mqtt.esm';

const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const urls = () => (typeof window !== 'undefined' && window.__relayUrls) || BROKERS;
const ROOT = 'lamma/room1/';

// open(code, role, onMsg): role 'h' (host) or 'g' (guest). Returns { send(obj), close(), up() }.
export function relayOpen(code, role, onMsg, onState) {
  const me = Math.random().toString(36).slice(2, 10);
  const inbox = ROOT + code + '/' + role, outbox = ROOT + code + '/' + (role === 'h' ? 'g' : 'h');
  const seen = new Set(), order = [];
  let n = 0, closed = false;
  const clients = urls().map((u) => {
    let c = null;
    try {
      c = mqtt.connect(u, { clientId: 'dg_' + me + '_' + Math.random().toString(36).slice(2, 6), clean: true, keepalive: 20, reconnectPeriod: 2500, connectTimeout: 8000 });
    } catch (e) { return null; }
    c.on('connect', () => { c.subscribe(inbox, { qos: 0 }); if (onState) onState(); });
    c.on('close', () => { if (onState) onState(); });
    c.on('error', () => { /* it retries by itself */ });
    c.on('message', (t, buf) => {
      if (closed || t !== inbox) return;
      let m; try { m = JSON.parse(buf.toString()); } catch (e) { return; }
      if (!m || m.f === me || !m.id || seen.has(m.id)) return;
      seen.add(m.id); order.push(m.id); if (order.length > 400) seen.delete(order.shift());
      try { onMsg(m.d, m.f); } catch (e) { /* a bad message is dropped */ }
    });
    return c;
  }).filter(Boolean);
  return {
    me,
    up: () => clients.some((c) => c.connected),
    send(d) {
      if (closed) return;
      const s = JSON.stringify({ f: me, id: me + (n++), d });
      for (const c of clients) if (c.connected) try { c.publish(outbox, s, { qos: 0 }); } catch (e) { /* next */ }
    },
    close() { closed = true; for (const c of clients) try { c.end(true); } catch (e) { /* gone */ } },
  };
}
