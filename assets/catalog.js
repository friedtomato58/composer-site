const workFilterNames = ['q', 'year', 'category', 'order'];

const browserNavigation = {
  current: () => new URL(location.href),
  readLink: link => new URL(link.href),
  writeLink: (link, target) => { link.href = target.href; },
  replace: target => history.replaceState(null, '', target),
};

function setLinkFilters(link, filters, navigation) {
  const target = navigation.readLink(link);
  target.search = filters.toString();
  navigation.writeLink(link, target);
}

function readWorkFilters(navigation) {
  const current = navigation.current().searchParams;
  const filters = new URLSearchParams();
  for (const name of workFilterNames) {
    const value = current.get(name);
    if (value) filters.set(name, value);
  }
  return filters;
}

function setupCatalogue(form, root, navigation, signal) {
  const list = root.querySelector('#work-list');
  const count = root.querySelector('#work-count');
  const empty = root.querySelector('#empty-results');
  const languageSwitch = root.querySelector('#language-switch');
  const controls = [...form.querySelectorAll('input, select')];
  const rows = [...list.querySelectorAll('[data-work]')].map(element => ({
    element,
    link: element.querySelector('.row-title a'),
    year: Number(element.dataset.year),
    categories: element.dataset.categories.split(' '),
    text: element.dataset.search.normalize('NFKC').toLowerCase(),
  }));
  const oldestFirst = [...rows].sort((a, b) => a.year - b.year);
  let renderedOrder = rows;

  function restoreControls() {
    const filters = readWorkFilters(navigation);
    for (const control of controls) {
      const value = filters.get(control.name) ?? '';
      control.value = value;
      if (control.value !== value) control.value = '';
    }
  }

  function updateResults() {
    const filters = new URLSearchParams();
    for (const control of controls) {
      const value = control.value.trim();
      if (value) filters.set(control.name, value);
    }
    const words = (filters.get('q') ?? '').normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
    const year = filters.get('year');
    const category = filters.get('category');
    const order = filters.get('order') === 'asc' ? oldestFirst : rows;

    let matches = 0;
    for (const row of order) {
      const visible = words.every(word => row.text.includes(word))
        && (!year || row.year === Number(year))
        && (!category || row.categories.includes(category));
      row.element.hidden = !visible;
      if (visible) {
        matches += 1;
        setLinkFilters(row.link, filters, navigation);
      }
      if (renderedOrder !== order) list.append(row.element);
    }
    renderedOrder = order;
    count.textContent = String(matches) + ' ' + (matches === 1 ? count.dataset.one : count.dataset.many);
    empty.hidden = matches > 0;
    setLinkFilters(languageSwitch, filters, navigation);

    const current = navigation.current();
    const previous = current.href;
    current.search = filters.toString();
    if (current.href !== previous) {
      try {
        navigation.replace(current);
      } catch {
        // The filters and links still work if a browser blocks local-file history updates.
      }
    }
  }

  restoreControls();
  form.hidden = false;
  updateResults();
  form.addEventListener('input', updateResults, { signal });
  form.addEventListener('submit', event => {
    event.preventDefault();
    updateResults();
  }, { signal });
  form.addEventListener('reset', () => queueMicrotask(updateResults), { signal });
  window.addEventListener('popstate', () => {
    restoreControls();
    updateResults();
  }, { signal });
}

function initializeSiteNavigation(root, navigation = browserNavigation, signal) {
  const catalogue = root.querySelector('#work-filters');
  if (catalogue) {
    setupCatalogue(catalogue, root, navigation, signal);
  } else {
    const filters = readWorkFilters(navigation);
    for (const link of root.querySelectorAll('[data-keep-work-filters]')) {
      setLinkFilters(link, filters, navigation);
    }
  }

  const sectionSwitch = root.querySelector('[data-keep-section]');
  if (sectionSwitch) {
    const alternate = navigation.readLink(sectionSwitch);
    function preserveSection() {
      alternate.hash = navigation.current().hash;
      navigation.writeLink(sectionSwitch, alternate);
    }
    preserveSection();
    window.addEventListener('hashchange', preserveSection, { signal });
  }
}

if (!document.getElementById('offline-site')) {
  initializeSiteNavigation(document);
}
