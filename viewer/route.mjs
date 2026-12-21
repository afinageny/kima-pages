const slugs = ['apartment','kitchen','toilet','bathroom','storage-1','storage-2','living-room','bedroom','hall','balcony'];
const views = new Set(['plan','3d','elevations','source','panel','collector','wiring']);

export function normalizeRoute(roomId, view, rooms) {
  if ((roomId === '4' || roomId === '5') && rooms.some(room => room.id === '8')) roomId = '8';
  if (roomId !== 'all' && !rooms.some(room => room.id === roomId)) roomId = rooms.find(room=>room.id==='1')?.id ?? rooms[0].id;
  if (!views.has(view) || (roomId === 'all' && view === 'elevations')) view = 'plan';
  return {roomId, view};
}

export function readRoute(url, rooms) {
  const requested = url.searchParams.get('room');
  const slug = requested==='children-room'?'bedroom':requested;
  const index = slugs.indexOf(slug);
  const roomId = index === 0 ? 'all' : index > 0 ? String(index) : slug;
  return normalizeRoute(roomId, url.searchParams.get('view'), rooms);
}

export function writeRoute(url, {roomId, view}) {
  const next = new URL(url);
  next.searchParams.set('room', slugs[roomId === 'all' ? 0 : Number(roomId)]);
  next.searchParams.set('view', view);
  return next;
}
