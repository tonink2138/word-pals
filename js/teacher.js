/* Teacher area: roster, results, moving results between devices. All data stays on this device unless exported. */
(function () {
  'use strict';
  const { el } = VK; let unlocked = false;
  // A gate to keep children out, not real security: anyone with the device can clear the browser data.
  const scramble = s => { let h = 2166136261; for (let r = 0; r < 500; r++) for (const c of s + r) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h.toString(36); };
  const learned = s => Object.entries(s.hits).filter(([k, n]) => n >= VK.MASTER && VK.byKey[k]).length;
  const sums = s => Object.values(s.days).reduce((a, d) => ({ ok: a.ok + d.ok, miss: a.miss + d.miss, sec: a.sec + d.sec, rounds: a.rounds + d.rounds }), { ok: 0, miss: 0, sec: 0, rounds: 0 });
  const acc = d => (d.ok + d.miss ? Math.round(d.ok / (d.ok + d.miss) * 100) + '%' : '-');
  const lastDay = s => { const d = Object.keys(s.days).sort().pop(); return d ? new Date(d + 'T12:00').toLocaleDateString('th-TH', { day: 'numeric', month: 'short' }) : 'ยังไม่เล่น'; };
  const freeCode = () => { const used = new Set(VK.db.students.map(s => s.code)); if (used.size > 8000) return ''; let c; do c = String(1000 + Math.floor(Math.random() * 9000)); while (used.has(c)); return c; };
  const PETS = ['cat', 'dog', 'pig', 'fox', 'bear', 'lion', 'duck', 'frog', 'tiger', 'panda', 'koala', 'rabbit', 'monkey', 'turtle', 'penguin', 'dolphin'].map(w => 'animals/' + w);
  const avatar = s => VK.pic(VK.byKey[s.avatar] || VK.byKey['animals/cat']);
  const head = (t, sub, to) => el('header', { class: 'top' }, VK.back(to || '#/'), el('h1', {}, t, sub && el('small', { text: sub })));

  VK.lockTeacher = () => { unlocked = false; };
  VK.teacher = function () { VK.me = null; unlocked ? list() : gate(); };

  function gate() {
    const isNew = !VK.db.teacher, input = el('input', { type: 'password', inputmode: 'numeric', autocomplete: 'off', maxlength: '8', 'aria-label': 'รหัสครู' }), msg = el('p', { role: 'status' });
    const form = el('form', { class: 'panel gate', onsubmit: e => {
      e.preventDefault(); const v = input.value;
      if (isNew) { if (!/^\d{6,8}$/.test(v)) return void (msg.textContent = 'ใช้ตัวเลข 6-8 ตัว'); const salt = Math.random().toString(36).slice(2); VK.db.teacher = { salt, hash: scramble(salt + v) }; VK.save(); }
      else if (scramble(VK.db.teacher.salt + v) !== VK.db.teacher.hash) { input.value = ''; return void (msg.textContent = 'รหัสไม่ถูกต้อง'); }
      unlocked = true; list();
    } }, el('h2', { text: isNew ? 'ตั้งรหัสครู (ตัวเลข 6-8 ตัว)' : 'ใส่รหัสครู' }), input, el('button', { class: 'btn yes', text: isNew ? 'ตั้งรหัส' : 'เข้าสู่หน้าครู' }), msg,
      el('p', { class: 'hint', text: isNew ? 'จดรหัสไว้ด้วย รหัสนี้ใช้กันเด็กเข้าหน้าครูบนเครื่องนี้' : '' }));
    VK.show('teacher', head('สำหรับครู'), form); input.focus();
  }

  function list(note) {
    const st = VK.db.students.slice().sort((a, b) => a.name.localeCompare(b.name, 'th'));
    const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: () => file.files[0] && merge(file.files[0]) });
    VK.show('teacher', head('ห้องเรียนของฉัน', `${st.length} คน`),
      note && el('p', { class: 'panel note', role: 'status', text: note }),
      el('div', { class: 'row left' }, el('button', { class: 'btn yes', text: 'เพิ่มนักเรียน', onclick: add }), st.length && el('button', { class: 'btn', text: 'พิมพ์บัตรรหัส', onclick: cards }), st.length && el('button', { class: 'btn', text: 'ส่งออกตาราง CSV', onclick: csv }),
        st.length && el('button', { class: 'btn', text: 'ส่งออกผลเครื่องนี้', onclick: () => save('wordpals-' + VK.today() + '.json', JSON.stringify({ app: 'wordpals', v: 1, students: VK.db.students }), 'application/json') }),
        el('button', { class: 'btn', text: 'รวมผลจากเครื่องอื่น', onclick: () => file.click() }), file, el('button', { class: 'btn', text: 'ออกจากหน้าครู', onclick: () => { unlocked = false; VK.go('#/'); } })),
      st.length ? el('div', { class: 'panel table' }, el('table', {}, el('thead', {}, el('tr', {}, ['นักเรียน', 'รหัส', 'ชั้น', 'เลเวล', 'จำได้ (คำ)', 'ตอบถูก', 'เวลา (นาที)', 'เล่นล่าสุด'].map(t => el('th', { scope: 'col', text: t })))),
        el('tbody', {}, st.map(s => { const d = sums(s); return el('tr', {}, el('th', { scope: 'row' }, el('button', { class: 'who', onclick: () => detail(s) }, avatar(s), el('b', { text: s.name }))), [s.code, s.grade ? VK.GRADES[s.grade][0] : '-', VK.levelOf(s.xp).lv, learned(s), acc(d), Math.round(d.sec / 60), lastDay(s)].map(v => el('td', { text: String(v) }))); }))))
        : el('div', { class: 'empty' }, VK.pic(VK.byKey['school/teacher']), el('p', { text: 'เพิ่มชื่อเล่นนักเรียน แล้วระบบจะสร้างรหัส 4 ตัวให้แต่ละคน' })));
  }

  function add() {
    const names = el('textarea', { rows: '6', placeholder: 'ใส่ชื่อเล่น บรรทัดละ 1 คน', 'aria-label': 'ชื่อเล่นนักเรียน' });
    const grade = el('select', { 'aria-label': 'ระดับชั้น' }, Object.entries(VK.GRADES).map(([g, x]) => el('option', { value: g, text: x[0] })));
    const d = VK.dialog(el('h2', { text: 'เพิ่มนักเรียน' }), el('p', { text: 'ใช้ชื่อเล่นก็พอ ไม่ต้องใส่ชื่อ-นามสกุลจริง' }), names, grade, el('div', { class: 'row' }, el('button', { class: 'btn', text: 'ยกเลิก', onclick: () => d.close() }), el('button', { class: 'btn yes', text: 'สร้างรหัส', onclick: () => {
      const all = names.value.split('\n').map(x => x.trim()).filter(Boolean); if (!all.length) return names.focus();
      all.forEach(name => { const code = freeCode(); if (code) VK.db.students.push(VK.student({ name, code, grade: grade.value, avatar: VK.sample(PETS, 1)[0], updated: Date.now() })); });
      const ok = VK.save(); d.close(); list(ok ? `เพิ่มแล้ว ${all.length} คน` : 'บันทึกไม่สำเร็จ พื้นที่ในเบราว์เซอร์อาจเต็ม');
    } }))); names.focus();
  }

  function detail(s) {
    const d = sums(s), hard = Object.entries(s.miss).filter(([k]) => VK.byKey[k]).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const days = [...Array(14)].map((_, i) => { const t = new Date(); t.setDate(t.getDate() - 13 + i); const k = [t.getFullYear(), String(t.getMonth() + 1).padStart(2, '0'), String(t.getDate()).padStart(2, '0')].join('-'); return [t.getDate(), (s.days[k] || { ok: 0 }).ok]; }), top = Math.max(1, ...days.map(x => x[1]));
    const name = el('input', { value: s.name, maxlength: '20', 'aria-label': 'ชื่อเล่น' }), grade = el('select', { 'aria-label': 'ระดับชั้น' }, Object.entries(VK.GRADES).map(([g, x]) => el('option', { value: g, text: x[0], selected: g === s.grade })));
    const cur = s.start < 0 ? '' : String(s.start), lands = VK.REGIONS.map((r, i) => [String(r.from), `เริ่มดินแดน ${i + 1} ${r.th}`]), known = cur === '' || lands.some(l => l[0] === cur);
    const begin = el('select', { 'aria-label': 'จุดเริ่มผจญภัย' }, [...(known ? [] : [['keep', `เริ่มด่าน ${s.start + 1} (จากแบบทดสอบ)`]]), ['', 'จุดเริ่ม: ตามชั้นเรียน'], ...lands].map(([v, t]) => el('option', { value: v, text: t, selected: v === cur })));
    const head2 = head(s.name, 'รหัส ' + s.code); head2.firstChild.addEventListener('click', e => { e.preventDefault(); list(); });
    VK.show('teacher', head2,
      el('div', { class: 'facts' }, [['เลเวล', VK.levelOf(s.xp).lv], ['จำได้', learned(s) + ' คำ'], ['ตอบถูก', acc(d)], ['เล่นจบ', d.rounds + ' รอบ'], ['เวลารวม', Math.round(d.sec / 60) + ' นาที'], ['ผ่านด่าน', Object.keys(s.path).filter(k => !k.startsWith('r-')).length], ['ผ่านท้าเวลา', Object.keys(s.path).filter(k => k.startsWith('r-')).length + ' จาก 27'], ['ดาว', s.stars]].map(([a, b]) => el('div', { class: 'panel' }, el('b', { text: String(b) }), el('span', { text: a })))),
      el('section', { class: 'panel' }, el('h2', { text: 'จำนวนข้อที่ตอบถูก 14 วันล่าสุด' }), el('div', { class: 'chart' }, days.map(([n, v]) => el('div', { 'aria-label': `วันที่ ${n}: ${v} ข้อ`, role: 'img' }, el('b', { text: v || '' }), el('i', { style: `height:${v / top * 90}px` }), el('span', { text: String(n) }))))),
      el('section', { class: 'panel' }, el('h2', { text: 'คำที่ควรทบทวน' }), hard.length ? el('div', { class: 'words' }, hard.map(([k, n]) => el('button', { class: 'word', onclick: () => VK.speak(VK.byKey[k].w) }, VK.pic(VK.byKey[k]), el('b', { class: 'en', lang: 'en', text: VK.byKey[k].w }), el('span', { text: `ผิด ${n} ครั้ง` })))) : el('p', { text: 'ยังไม่มีคำที่ตอบผิด' })),
      el('section', { class: 'panel' }, el('h2', { text: 'ความก้าวหน้าตามหมวด' }), VK.cats.map(c => { const m = c.words.filter(w => (s.hits[w.key] || 0) >= VK.MASTER).length; return el('div', { class: 'cat-row' }, el('span', { text: c.th }), el('span', { class: 'bar' }, el('i', { style: `width:${m / c.words.length * 100}%` })), el('span', { text: `${m}/${c.words.length}` })); })),
      el('section', { class: 'panel' }, el('h2', { text: 'แก้ไขข้อมูล' }), el('div', { class: 'row left' }, name, grade, begin, el('button', { class: 'btn yes', text: 'บันทึก', onclick: () => { s.name = name.value.trim() || s.name; s.grade = grade.value; if (begin.value !== 'keep') s.start = begin.value === '' ? -1 : +begin.value; s.updated = Date.now(); VK.save(); detail(s); } }),
        el('button', { class: 'btn', text: 'เปลี่ยนรหัส', onclick: () => { s.code = freeCode() || s.code; s.updated = Date.now(); VK.save(); detail(s); } }),
        el('button', { class: 'btn no', text: 'ลบนักเรียน', onclick: () => { const q = VK.dialog(el('h2', { text: `ลบ ${s.name}?` }), el('p', { text: 'ผลการเรียนของนักเรียนคนนี้ในเครื่องนี้จะหายไปและกู้คืนไม่ได้' }), el('div', { class: 'row' }, el('button', { class: 'btn', text: 'ไม่ลบ', onclick: () => q.close() }), el('button', { class: 'btn no', text: 'ลบถาวร', onclick: () => { VK.db.students = VK.db.students.filter(x => x !== s); VK.save(); q.close(); list(`ลบ ${s.name} แล้ว`); } }))); } }))));
  }

  function cards() {
    const h = head('บัตรรหัสนักเรียน', 'ตัดแจกนักเรียน'); h.firstChild.addEventListener('click', e => { e.preventDefault(); list(); }); h.append(el('button', { class: 'btn yes', text: 'พิมพ์', onclick: () => print() }));
    VK.show('teacher', h, el('div', { class: 'id-cards' }, VK.db.students.map(s => el('div', { class: 'panel id-card' }, avatar(s), el('b', { text: s.name }), el('span', { class: 'en', text: s.code })))));
  }

  function save(name, text, type) { const url = URL.createObjectURL(new Blob([text], { type })), a = el('a', { href: url, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); }
  function csv() {
    const cell = v => { v = String(v); if (/^[=+\-@\t]/.test(v) && v !== '-') v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    const rows = [['ชื่อ', 'รหัส', 'ชั้น', 'คำที่จำได้', 'ตอบถูก', 'ตอบผิด', 'รอบ', 'นาที', 'วันที่เล่น', 'คำที่ควรทบทวน'], ...VK.db.students.map(s => { const d = sums(s); return [s.name, s.code, s.grade ? VK.GRADES[s.grade][0] : '', learned(s), d.ok, d.miss, d.rounds, Math.round(d.sec / 60), Object.keys(s.days).length, Object.entries(s.miss).sort((a, b) => b[1] - a[1]).slice(0, 5).map(x => x[0].split('/')[1]).join(' ')]; })];
    save('wordpals-' + VK.today() + '.csv', '\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n'), 'text/csv');
  }

  /** Same student id: keep the larger count of each figure, so importing the same file twice changes nothing. */
  VK.mergeStudents = function (incoming) {
    let added = 0, updated = 0, recoded = 0;
    const max = (a, b) => { for (const k in b) a[k] = Math.max(Object.hasOwn(a, k) ? a[k] : 0, b[k]); };
    incoming.map(VK.student).forEach(n => {
      if (!n.name || n.id === 'guest') return;
      const o = VK.db.students.find(s => s.id === n.id);
      if (o) { if (n.updated > o.updated) { o.name = n.name; o.grade = n.grade || o.grade; if (n.start >= 0) o.start = n.start; o.avatar = n.avatar; o.pal = n.pal || o.pal; o.updated = n.updated; } max(o.hits, n.hits); max(o.miss, n.miss); max(o.path, n.path); o.stars = Math.max(o.stars, n.stars); o.xp = Math.max(o.xp, n.xp); if (o.start < 0) o.start = n.start; max(o.half, n.half); for (const d in n.days) max(o.days[d] ||= { ok: 0, miss: 0, rounds: 0, sec: 0 }, n.days[d]); updated++; }
      else { if (!n.code || VK.db.students.some(s => s.code === n.code)) { n.code = freeCode(); recoded++; } VK.db.students.push(n); added++; }
    });
    return { added, updated, recoded };
  };
  async function merge(f) {
    try {
      const j = JSON.parse(await f.text()); if (j.app !== 'wordpals' || !Array.isArray(j.students)) throw 0;
      const r = VK.mergeStudents(j.students); VK.save(); list(`รวมผลแล้ว: เพิ่ม ${r.added} คน อัปเดต ${r.updated} คน` + (r.recoded ? ` (ได้รหัสใหม่ ${r.recoded} คนเพราะรหัสซ้ำ)` : ''));
    } catch (e) { list('เปิดไฟล์นี้ไม่ได้ ต้องเป็นไฟล์ที่ส่งออกจาก Word Pals'); }
  }
})();
