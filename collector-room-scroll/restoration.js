// The collection only reads the existing sandbox record. The native course owns every write.
(() => {
  const key='kotoba-550-sandbox-v1';
  function read() {
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if(saved?.version===1)return saved;
    } catch {}
    return {};
  }
  function material(store,id) {
    if(store.done?.[id])return 'restored';
    // Pre-position saves can still contain a written attempt or a recorded self-check.
    const draft=store.drafts?.[id];
    const position=store.positions?.[id];
    // A reader saves its opening position before the learner acts.
    const practiced=window.CourseCore?.validPosition(position) &&
      (position.unlocked>0 || position.heard || position.firstResponse!=null || position.selected?.length);
    if(practiced || (draft && Object.values(draft).some(value=>
      typeof value==='string' && value.trim() || value && typeof value==='object' && Object.keys(value).length)))
      return 'partial';
    return 'untouched';
  }
  function art(pose,dye) {
    const root=dye==='partial' || dye==='untouched' ? 'materials/restoration/'+dye : '../collector-room-light/art/scrolls';
    return root+'/'+pose+'.webp';
  }
  function tally(lessons,store) {
    return lessons.reduce((sum,l)=>sum+Number(Boolean(store.done?.[l.id])),0);
  }
  window.KotobaRestoration={key,read,material,art,tally};
})();
