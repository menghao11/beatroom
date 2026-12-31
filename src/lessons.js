export const drums = [
  { id:'kick', key:'V', label:'底鼓', color:'#fdbe76', object:'Kick', position:[0,.49,.02], zone:[0,.54,-.24] },
  { id:'snare', key:'F', label:'军鼓', color:'#e9a8fc', object:'Snare', position:[-.53,.875,.43] },
  { id:'hat', key:'J', label:'踩镲', color:'#e0f783', object:'HiHat', position:[-1.04,1.203,.07] },
  { id:'high', key:'G', label:'高音通鼓', color:'#baaaff', object:'HighTom', position:[-.36,1.22,-.37] },
  { id:'mid', key:'H', label:'中音通鼓', color:'#a6b7ff', object:'MidTom', position:[.27,1.27,-.40] },
  { id:'floor', key:'K', label:'落地通鼓', color:'#9cdaff', object:'FloorTom', position:[.76,.89,.21] },
  { id:'crash', key:'D', label:'碎音镲', color:'#f2ce8b', object:'Crash', position:[-1.02,1.60,-.77] },
  { id:'ride', key:'L', label:'叮叮镲', color:'#f2ce8b', object:'Ride', position:[1.00,1.44,-.57] },
];

const pulse = [0,2,4,6];
const eighths = [0,1,2,3,4,5,6,7];
export const lessons = [
  { title:'稳住四拍', tag:'入门', bpm:65, summary:'认识拍子与踩镲', description:'用踩镲均匀地敲出四分音符。每小节数「1、2、3、4」，每个数字敲一次。', tip:'右手按 J。先跟着节拍器数拍，再开始敲。', pattern:[{hat:pulse}] },
  { title:'第一支摇滚节奏', tag:'基础', bpm:75, summary:'底鼓与军鼓的配合', description:'踩镲保持四拍，底鼓落在第 1、3 拍，军鼓落在第 2、4 拍。', tip:'V 是底鼓，F 是军鼓。J 要和它们同时落下。', pattern:[{hat:pulse,kick:[0,4],snare:[2,6]}] },
  { title:'让节奏动起来', tag:'进阶', bpm:85, summary:'八分音符与切分底鼓', description:'踩镲改成均匀的八分音符，数「1 和 2 和 3 和 4 和」。底鼓在第 3 拍后的「和」上再敲一次。', tip:'先用 J 敲稳八分音符，再补上 F 和 V。', pattern:[{hat:eighths,kick:[0,4,5],snare:[2,6]}] },
  { title:'四小节过门', tag:'挑战', bpm:95, summary:'用通鼓串起一个乐句', description:'先打三小节摇滚节奏。最后一小节从第 3 拍开始，用军鼓和三颗通鼓做四下过门。', tip:'过门顺序是 F、G、H、K，每个键占半拍。', pattern:[{hat:eighths,kick:[0,4],snare:[2,6]},{hat:eighths,kick:[0,4],snare:[2,6]},{hat:eighths,kick:[0,4],snare:[2,6]},{hat:[0,1,2,3],kick:[0],snare:[2,4],high:[5],mid:[6],floor:[7]}] },
];

export const totalBars = 4;
export const patternAt = (lesson, bar) => lesson.pattern[bar % lesson.pattern.length];
export function targetsFor(lesson, bpm, start, bars = totalBars) {
  const step = 30 / bpm;
  return Array.from({ length: bars }, (_, bar) =>
    Object.entries(patternAt(lesson, bar)).flatMap(([id, hits]) =>
      hits.map(slot => ({ id, time: start + (bar * 8 + slot) * step, result: null }))
    )
  ).flat();
}
export function judge(targets, id, time, window) {
  const match = targets.filter(note => note.id === id && !note.result && Math.abs(note.time - time) <= window)
    .sort((a, b) => Math.abs(a.time - time) - Math.abs(b.time - time))[0];
  if (!match) return null;
  const offset = time - match.time;
  match.result = Math.abs(offset) <= .075 ? '准拍' : offset < 0 ? '偏早' : '偏晚';
  return match.result;
}
