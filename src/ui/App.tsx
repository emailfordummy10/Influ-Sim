import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { World, Marker } from '../game/World';
import { RENTAL_ROOM } from '../game/room';
import type { Interaction } from '../game/catalog';
import { daylight } from '../game/daylight';
import { clock, dayOf, load, reducer, save, ContentType } from '../game/state';
import { Feed, Publish, Sheet, Studio } from './Sheets';
import { InstallButton } from './Install';

type Panel = Interaction | 'feed' | 'publish' | null;
type Busy = { label: string; dark: boolean } | null;

export function App() {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [dest, setDest] = useState<[number, number] | null>(null);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const timers = useRef<number[]>([]);

  const later = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
  const say = useCallback((text: string) => {
    setToast(text);
    later(2600, () => setToast((t) => (t === text ? '' : t)));
  }, []);

  useEffect(() => {
    let w: World;
    try {
      w = new World(canvas.current!, RENTAL_ROOM, { select: (i) => setPanel(i), destination: setDest });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    world.current = w;
    const onResize = () => setMarkers(w.resize(96, 104));
    onResize();
    w.start();
    const ro = new ResizeObserver(onResize);
    ro.observe(canvas.current!);
    return () => { ro.disconnect(); w.dispose(); timers.current.forEach(clearTimeout); };
  }, []);

  useEffect(() => { world.current?.setEnvironment(state.minutes, state); save(state); }, [state]);

  // one in-game minute every half second; time pauses while a menu is open
  useEffect(() => {
    if (panel || busy) return;
    const id = window.setInterval(() => dispatch({ type: 'tick', minutes: 1 }), 500);
    return () => clearInterval(id);
  }, [panel, busy]);

  const use = (i: Interaction) => {
    if (busy) return;
    setPanel(null);
    world.current?.goTo(i, () => setPanel(i));
  };

  const record = (content: ContentType) => {
    setPanel(null);
    setBusy({ label: 'กำลังถ่ายทำ…', dark: false });
    const release = world.current!.perform('work');
    later(3000, () => {
      dispatch({ type: 'record', content });
      release();
      setBusy(null);
      setPanel('publish');
    });
  };

  const sleep = () => {
    setPanel(null);
    setBusy({ label: 'หลับฝันดี…', dark: false });
    const release = world.current!.perform('sleep');
    later(1600, () => setBusy({ label: 'หลับฝันดี…', dark: true }));
    later(3000, () => { dispatch({ type: 'sleep' }); release(); setBusy(null); say('เช้าวันใหม่ พลังงานเต็มแล้ว'); });
  };

  const tap = (e: React.PointerEvent) => {
    if (busy) return;
    if (panel) return setPanel(null);
    const r = e.currentTarget.getBoundingClientRect();
    world.current?.tap(e.clientX - r.left, e.clientY - r.top);
  };

  const d = daylight(state.minutes);
  const close = () => setPanel(null);

  return (
    <main className="phone" style={{ background: d.background }}>
      <canvas ref={canvas} onPointerDown={tap} aria-label="ห้องเช่า 3D แตะพื้นเพื่อเดิน แตะสิ่งของเพื่อใช้งาน" />
      {error && <p className="error">เปิดภาพ 3D ไม่ได้: {error}</p>}

      {!panel && !busy && markers.map((m) => (
        <button key={m.id} className="marker" style={{ left: m.x, top: m.y }} onClick={() => use(m.id)}>{m.label}</button>
      ))}
      {dest && <span className="dest" style={{ left: dest[0], top: dest[1] }} />}

      <div className="hud">
        <div className="card followers">
          <small>ผู้ติดตาม</small>
          <b data-testid="followers">{state.followers.toLocaleString()}</b>
        </div>
        <button className="card time" disabled={!!busy} onClick={() => { dispatch({ type: 'tick', minutes: 120 }); say('ผ่านไป 2 ชั่วโมง'); }}>
          <small>วันที่ {dayOf(state.minutes)} · {d.night ? 'กลางคืน' : 'กลางวัน'}</small>
          <b>{clock(state.minutes)}</b>
          <i>+2 ชม.</i>
        </button>
        <div className="card energy">
          <small>พลังงาน</small>
          <b>{state.energy}</b>
          <span className="bar"><span style={{ width: `${state.energy}%` }} /></span>
        </div>
      </div>

      {!panel && !busy && <InstallButton />}

      {toast && <div className="toast" role="status">{toast}</div>}
      {busy && (
        <div className={`busy ${busy.dark ? 'dark' : ''}`}>
          <div>{busy.label}<span className="progress" /></div>
        </div>
      )}

      {!busy && !panel && (
        <nav className="dock">
          <button className="primary" onClick={() => (state.draft ? setPanel('publish') : use('computer'))}>
            {state.draft ? 'โพสต์คลิปที่ค้างไว้' : 'สร้างคอนเทนต์'}
          </button>
          <button className="secondary" onClick={() => setPanel('feed')}>โซเชียล</button>
        </nav>
      )}

      {panel === 'computer' && (
        <Sheet title="คอมพิวเตอร์รุ่นเก่า" onClose={close}>
          {state.draft ? (
            <button className="primary" onClick={() => setPanel('publish')}>โพสต์คลิปที่ค้างไว้</button>
          ) : <Studio state={state} onRecord={record} />}
        </Sheet>
      )}
      {panel === 'publish' && state.draft && (
        <Sheet title="โพสต์ลงโซเชียล" onClose={close}>
          <Publish
            draft={state.draft}
            onDiscard={() => { dispatch({ type: 'discard' }); close(); }}
            onPublish={(caption) => {
              dispatch({ type: 'publish', caption, random: Math.random() });
              setPanel('feed');
              say('โพสต์แล้ว มีคนกดติดตามเพิ่ม');
            }}
          />
        </Sheet>
      )}
      {panel === 'feed' && (
        <Sheet title="โซเชียลของฉัน" onClose={close}>
          <Feed state={state} onReset={() => { dispatch({ type: 'reset' }); close(); }} />
        </Sheet>
      )}
      {panel === 'sleep' && (
        <Sheet title="เตียงเก่า" onClose={close}>
          <p className="hint">สปริงดังเอี๊ยดอ๊าด แต่ก็นอนได้ ตื่นอีกทีตอน 07:00</p>
          <button className="primary" onClick={sleep}>นอนพักผ่อน</button>
        </Sheet>
      )}
      {panel === 'fridge' && (
        <Sheet title="ตู้เย็นเล็ก" onClose={close}>
          <p className="hint">{state.meals ? `เหลือของกิน ${state.meals} อย่าง` : 'ตู้ว่างแล้ว พรุ่งนี้จะมีของใหม่'}</p>
          <button className="primary" disabled={!state.meals || state.energy >= 100}
            onClick={() => { dispatch({ type: 'eat' }); close(); say('อิ่มแล้ว พลังงานเพิ่มขึ้น'); }}>
            {state.energy >= 100 ? 'ยังไม่หิว' : 'กินข้าว (+25 พลังงาน)'}
          </button>
        </Sheet>
      )}
      {(panel === 'fan' || panel === 'lamp' || panel === 'curtain') && (
        <Sheet title={{ fan: 'พัดลมเก่า', lamp: 'โคมไฟหัวเตียง', curtain: 'หน้าต่าง' }[panel]} onClose={close}>
          <p className="hint">{{ fan: 'ส่ายไม่ได้แล้ว แต่ยังเย็นอยู่', lamp: 'แสงอุ่น ๆ เหมาะกับตอนกลางคืน', curtain: 'ผ้าม่านผืนเดิมของห้องเช่า' }[panel]}</p>
          <button className="primary" onClick={() => { dispatch({ type: 'toggle', key: panel }); close(); }}>
            {panel === 'curtain' ? (state.curtain ? 'ปิดม่าน' : 'เปิดม่าน') : state[panel] ? 'ปิด' : 'เปิด'}
          </button>
        </Sheet>
      )}
      {panel === 'boxes' && (
        <Sheet title="กล่องย้ายบ้าน" onClose={close}>
          <p className="hint">ของที่ยังไม่ได้แกะ สักวันจะย้ายไปบ้านที่ใหญ่กว่านี้</p>
          <button className="primary" onClick={close}>สู้ต่อไป</button>
        </Sheet>
      )}
    </main>
  );
}
