import React, { useState } from 'react';
import { CONTENT, ContentType, GameState, RECORD_COST, isPrime } from '../game/state';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="sheet" role="dialog" aria-label={title}>
      <header>
        <h2>{title}</h2>
        <button className="close" onClick={onClose} aria-label="ปิด">✕</button>
      </header>
      <div className="sheet-body">{children}</div>
    </div>
  );
}

export function Studio({ state, onRecord }: { state: GameState; onRecord: (t: ContentType) => void }) {
  const tired = state.energy < RECORD_COST;
  return (
    <>
      <p className="hint">
        {tired ? 'พลังงานไม่พอ กินข้าวจากตู้เย็นหรือนอนก่อนนะ' : `ใช้พลังงาน ${RECORD_COST} และเวลา 1 ชั่วโมง`}
        {!tired && isPrime(state.minutes) && ' · ตอนนี้ช่วงคนดูเยอะ'}
      </p>
      <div className="choices">
        {(Object.keys(CONTENT) as ContentType[]).map((k) => (
          <button key={k} className={`choice ${k}`} disabled={tired} onClick={() => onRecord(k)}>
            <b>{CONTENT[k].name}</b>
            <small>{state.posts[0]?.type === k ? 'เพิ่งทำไป คนดูอาจเบื่อ' : 'คอนเทนต์สดใหม่'}</small>
          </button>
        ))}
      </div>
    </>
  );
}

export function Publish({ draft, onPublish, onDiscard }: { draft: ContentType; onPublish: (c: string) => void; onDiscard: () => void }) {
  const [caption, setCaption] = useState<string>(CONTENT[draft].captions[0]);
  return (
    <>
      <p className="hint">ถ่าย “{CONTENT[draft].name}” เสร็จแล้ว เลือกแคปชัน</p>
      <div className="captions">
        {CONTENT[draft].captions.map((c) => (
          <button key={c} className={c === caption ? 'on' : ''} aria-pressed={c === caption} onClick={() => setCaption(c)}>{c}</button>
        ))}
      </div>
      <button className="primary" onClick={() => onPublish(caption)}>โพสต์เลย</button>
      <button className="ghost" onClick={onDiscard}>ลบคลิปนี้</button>
    </>
  );
}

export function Feed({ state, onReset }: { state: GameState; onReset: () => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <div className="profile">
        <div className="avatar" />
        <div><b>@nong_newbie</b><small>คนธรรมดาที่อยากดัง</small></div>
        <div className="stat"><b>{state.followers.toLocaleString()}</b><small>ผู้ติดตาม</small></div>
      </div>
      {state.posts.length === 0 && <p className="hint">ยังไม่มีโพสต์ กดปุ่ม “สร้างคอนเทนต์” เพื่อลงคลิปแรก</p>}
      {state.posts.map((p) => (
        <article key={p.id} className="post">
          <div className={`thumb ${p.type}`} />
          <div>
            <b>{p.caption}</b>
            <small>วันที่ {p.day} · {CONTENT[p.type].name}</small>
            <small>ดู {p.views.toLocaleString()} · ถูกใจ {p.likes.toLocaleString()} · ติดตาม +{p.gain}</small>
          </div>
        </article>
      ))}
      <button className="ghost" onClick={() => (confirm ? (onReset(), setConfirm(false)) : setConfirm(true))}>
        {confirm ? 'แตะอีกครั้งเพื่อลบเซฟและเริ่มใหม่' : 'เริ่มเกมใหม่'}
      </button>
    </>
  );
}
