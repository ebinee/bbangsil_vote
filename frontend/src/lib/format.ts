// 날짜/시간 표시 포맷. toLocaleString은 브라우저마다 결과가 달라서
// (iOS는 "18시 21분 58초", 크롬은 "오후 6:21" 등) 직접 숫자를 조립해 어디서나 똑같이 보이게 한다.

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toDate(value: string | Date) {
  return value instanceof Date ? value : new Date(value);
}

/** 21:00:01 */
export function formatClock(value: string | Date = new Date()) {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 12/1(월) 21:00 */
export function formatShortDateTime(value: string | Date) {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}/${d.getDate()}(${WEEKDAYS[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 2026.12.01 21:00:01 */
export function formatFullDateTime(value: string | Date) {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${formatClock(d)}`;
}

/** "2026-09-01" 같은 날짜 문자열 → 2026.9.1 (시간대 영향 없이 그대로 읽는다) */
export function formatPlainDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return `${y}.${m}.${d}`;
}
