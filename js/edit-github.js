// Сохранение с сайта: редактор делает коммит в репозиторий проекта и в репозиторий сайта.
// Для этого нужен ключ GitHub. Его создаёт и вводит сам автор, ключ живёт только в его браузере и уходит только на api.github.com.
const GitHub = {
  owner: 'SenichSan',
  homes: [{ repo: 'delocesti', branch: 'new-map', dir: 'site/', name: 'проект' }, { repo: 'delocesti-demo', branch: 'main', dir: '', name: 'сайт' }],
  link: 'https://github.com/settings/personal-access-tokens/new?name=Delocesti&description=' + encodeURIComponent('Сохранение из редактора Delocesti') + '&expires_in=90&contents=write',
  KEY: 'delocesti-key',

  get key() { try { return sessionStorage.getItem(this.KEY) || localStorage.getItem(this.KEY) || ''; } catch (e) { return this.mem || ''; } },
  keep(key, always) { this.mem = key; try { sessionStorage.setItem(this.KEY, key); always ? localStorage.setItem(this.KEY, key) : localStorage.removeItem(this.KEY); } catch (e) { /* останется до закрытия страницы */ } },
  forget() { this.mem = ''; try { sessionStorage.removeItem(this.KEY); localStorage.removeItem(this.KEY); } catch (e) { /* хранилища нет */ } },

  async call(home, path, { method = 'GET', body, raw } = {}) {
    let r; try { r = await fetch(`https://api.github.com/repos/${this.owner}/${home.repo}${path}`, { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + this.key, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, body: body && JSON.stringify(body) }); }
    catch (e) { throw this.fail('Нет связи с GitHub. Правки остались в этом браузере, попробуйте ещё раз'); }
    if (r.ok) return raw ? r.text() : r.json(); const code = r.status;
    if (code === 401) throw this.fail('Ключ не подошёл или его срок вышел. Введите новый', { key: true });
    if (code === 403 || code === 404) throw this.fail(`У ключа нет доступа к репозиторию ${home.repo}. При создании ключа выберите оба репозитория и право Contents: Read and write`, { key: true });
    throw this.fail(`GitHub ответил ошибкой ${code}. Правки остались в этом браузере`, { code });
  },
  fail(nice, more) { return Object.assign(new Error(nice), { nice, ...more }); },

  // Правки накладываются на то, что лежит в репозитории сейчас, поэтому чужая работа рядом не затирается.
  // list: что поменяли. blobs: новые рисунки, имя файла и его содержимое. Возвращает файлы полок после правки
  async commit(home, list, blobs, message) {
    for (let turn = 0; ; turn++) {
      const at = (await this.call(home, '/git/ref/heads/' + home.branch)).object.sha, root = (await this.call(home, '/git/commits/' + at)).tree.sha;
      const text = Object.fromEntries(await Promise.all(SHELVES.map(async n => [n, await this.call(home, `/contents/${home.dir}data/${n}.json?ref=${at}`, { raw: true })]))), files = Object.fromEntries(SHELVES.map(n => [n, JSON.parse(text[n])]));
      for (const { p, now } of list) Store.put(p, now === null ? undefined : Store.copy(now), files);
      const tree = SHELVES.map(n => ({ path: `${home.dir}data/${n}.json`, mode: '100644', type: 'blob', content: DATA.print(files[n]) })).filter((q, i) => q.content !== text[SHELVES[i]]); if (!tree.length) return files;
      for (const n in blobs) tree.push({ path: `${home.dir}map/materials/${n}`, mode: '100644', type: 'blob', sha: (await this.call(home, '/git/blobs', { method: 'POST', body: { content: blobs[n].split(',')[1], encoding: 'base64' } })).sha });
      const made = await this.call(home, '/git/trees', { method: 'POST', body: { base_tree: root, tree } }), mine = await this.call(home, '/git/commits', { method: 'POST', body: { message, tree: made.sha, parents: [at] } });
      try { await this.call(home, '/git/refs/heads/' + home.branch, { method: 'PATCH', body: { sha: mine.sha } }); return files; } catch (e) { if (e.code !== 422 || turn > 2) throw e; }   // пока сохраняли, в репозитории что-то поменялось: повторить поверх нового
    }
  }
};
