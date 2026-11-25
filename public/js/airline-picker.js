(() => {
  const fold = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
  function rankAirlines(names, query) {
    const q = fold(query);
    const score = name => {
      const n = fold(name);
      if (!q) return 4;
      if (n === q) return 0;
      if (n.startsWith(q)) return 1;
      if (n.split(/\s+/).some(word => word.startsWith(q))) return 2;
      return n.includes(q) ? 3 : 4;
    };
    return names.map(name => ({name, score:score(name)}))
      .sort((a,b) => a.score-b.score || a.name.localeCompare(b.name, undefined, {sensitivity:'base'}));
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = {rankAirlines};
  if (typeof document === 'undefined') return;
  document.querySelectorAll('[data-airline-picker]').forEach(root => {
    const input = root.querySelector('input');
    const toggle = root.querySelector('button');
    const menu = root.querySelector('.pv-airline-menu');
    const list = root.querySelector('[role=listbox]');
    const status = root.querySelector('[role=status]');
    const source = root.querySelector('datalist');
    const names = [...new Set([...source.options].map(option => option.value).filter(Boolean))];
    let options = [], active = -1, opened = false;
    input.removeAttribute('list');
    input.setAttribute('role','combobox');
    input.setAttribute('aria-autocomplete','list');
    input.setAttribute('aria-controls',list.id);
    input.setAttribute('aria-expanded','false');
    toggle.hidden = false;
    function setActive(index) {
      active = index;
      options.forEach((option,i) => option.setAttribute('aria-selected',String(i===active)));
      if (active < 0) input.removeAttribute('aria-activedescendant');
      else {
        input.setAttribute('aria-activedescendant',options[active].id);
        options[active].scrollIntoView({block:'nearest'});
      }
    }
    function close() {
      opened = false;
      menu.hidden = true;
      input.setAttribute('aria-expanded','false');
      toggle.setAttribute('aria-expanded','false');
      setActive(-1);
    }
    function choose(index) {
      input.value = options[index].textContent;
      close();
      input.dispatchEvent(new Event('change',{bubbles:true}));
      input.focus();
    }
    function render() {
      const ranked = rankAirlines(names,input.value);
      const matches = ranked.filter(item => item.score < 4).length;
      list.replaceChildren();
      options = ranked.map((item,index) => {
        const option = document.createElement('li');
        option.id = list.id+'-'+index;
        option.setAttribute('role','option');
        option.setAttribute('aria-selected','false');
        option.textContent = item.name;
        if (item.score < 4) option.classList.add('is-match');
        option.addEventListener('pointerdown',event => event.preventDefault());
        option.addEventListener('click',() => choose(index));
        list.append(option);
        return option;
      });
      active = -1;
      input.removeAttribute('aria-activedescendant');
      status.textContent = fold(input.value)
        ? (matches ? matches+' matching airline'+(matches===1?'':'s')+' first · '+names.length+' total' : 'No matching airline. Browse all airlines below.')
        : names.length+' airlines · type to bring matches to the top';
      menu.hidden = false;
      list.scrollTop = 0;
      input.setAttribute('aria-expanded','true');
      toggle.setAttribute('aria-expanded','true');
      opened = true;
    }
    input.addEventListener('focus',render);
    input.addEventListener('click',() => { if (!opened) render(); });
    input.addEventListener('input',render);
    input.addEventListener('keydown',event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!opened) render();
        if (!options.length) return;
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        setActive(active < 0 ? (delta===1?0:options.length-1) : (active+delta+options.length)%options.length);
      } else if (event.key === 'Enter' && opened && active >= 0) {
        event.preventDefault(); choose(active);
      } else if (event.key === 'Escape' && opened) {
        event.preventDefault(); close();
      } else if (event.key === 'Tab') close();
    });
    toggle.addEventListener('click',() => {
      if (opened) close();
      else { input.focus(); if (!opened) render(); }
    });
    document.addEventListener('pointerdown',event => { if (!root.contains(event.target)) close(); });
    root.addEventListener('focusout',() => {
      setTimeout(() => { if (!root.contains(document.activeElement)) close(); },0);
    });
  });
})();
