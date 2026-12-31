// 玩家选过的歌曲文件存在手机本地（IndexedDB），下次不用再选。不会上传到任何地方。
function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('dawanji-dance', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('songs');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function run(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('songs', mode);
    const request = action(tx.objectStore('songs'));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
  });
}
export const saveSong = (id, record) => run('readwrite', (store) => store.put(record, id));
export const loadSong = (id) => run('readonly', (store) => store.get(id));
export const removeSong = (id) => run('readwrite', (store) => store.delete(id));
