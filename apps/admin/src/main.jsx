import {NewsletterPanel} from './newsletter.jsx';
import React, {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import '../../../packages/ui/style.css';
import {readApiResponse} from './response.mjs';

const blank = {title: '', description: '', url: '', category: 'Keşfet', position: 0, active: true};
const REFRESH_KEY = 'philoshelf.refresh';

function formatDate(iso) {
  if (!iso) return '—';
  const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function App() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [refreshToken, setRefreshToken] = useState(() => sessionStorage.getItem(REFRESH_KEY) || '');
  const [connected, setConnected] = useState(false);
  const [tab, setTab] = useState('links');
  const [links, setLinks] = useState([]);
  const [profile, setProfile] = useState({name: '', bio: ''});
  const [seriesConfig, setSeriesConfig] = useState({
    title: '15 Dakikalık Seri',
    subtitle: '',
    duration_minutes: 15,
    total_days: 30,
  });
  const [seriesDays, setSeriesDays] = useState([]);
  const [seriesStats, setSeriesStats] = useState({userCount: 0, totalCompletions: 0});
  const [books, setBooks] = useState([]);
  const [bookSearch, setBookSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [userQuery, setUserQuery] = useState('');
  const [userFilter, setUserFilter] = useState('all');
  const [selectedDay, setSelectedDay] = useState(1);
  const [dayForm, setDayForm] = useState({
    day: 1,
    title: '1. Gün',
    description: '',
    url: '',
    duration_minutes: 15,
    published: true,
  });
  const [form, setForm] = useState({...blank});
  const [id, setId] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function saveTokens(next) {
    setAccessToken(next.accessToken || '');
    setRefreshToken(next.refreshToken || '');
    if (next.refreshToken) sessionStorage.setItem(REFRESH_KEY, next.refreshToken);
    else sessionStorage.removeItem(REFRESH_KEY);
  }

  async function refreshAccess(currentRefresh = refreshToken) {
    if (!currentRefresh) throw Error('Oturum gerekli');
    const r = await fetch('/api/admin/refresh', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({refreshToken: currentRefresh}),
    });
    const d = await readApiResponse(r);
    if (!r.ok) {
      saveTokens({});
      setConnected(false);
      throw Error(d.error || 'Oturum yenilenemedi');
    }
    saveTokens(d);
    return d.accessToken;
  }

  async function api(path, method = 'GET', body, token = accessToken) {
    const send = async (access) =>
      fetch('/api/admin' + path, {
        method,
        headers: {
          Authorization: `Bearer ${access}`,
          'Content-Type': 'application/json',
        },
        ...(body ? {body: JSON.stringify(body)} : {}),
      });

    let r = await send(token);
    if (r.status === 401 && refreshToken) {
      const nextAccess = await refreshAccess();
      r = await send(nextAccess);
    }
    const d = await readApiResponse(r);
    if (!r.ok) throw Error(d.error);
    return d;
  }

  async function load(token = accessToken) {
    const [d, s, u, tree] = await Promise.all([
      api('/links', 'GET', null, token),
      api('/series', 'GET', null, token),
      api('/users', 'GET', null, token),
      api('/books/2027', 'GET', null, token),
    ]);
    setLinks(d.links);
    setProfile(d.profile);
    setSeriesConfig(s.config);
    setSeriesDays(s.days);
    setSeriesStats(s.stats);
    setUsers(u.users || []);
    setBooks(tree.books || []);
    const current = s.days.find((item) => item.day === selectedDay) || s.days[0];
    if (current) {
      setSelectedDay(current.day);
      setDayForm({...current, published: Boolean(current.published)});
    }
    setConnected(true);
  }

  function selectDay(dayNum, daysList = seriesDays) {
    const found = daysList.find((item) => item.day === dayNum);
    if (!found) return;
    setSelectedDay(found.day);
    setDayForm({...found, published: Boolean(found.published)});
  }

  async function saveDay(advanceNext = false) {
    await action(async () => {
      const res = await api('/series/days/' + dayForm.day, 'PUT', {
        title: dayForm.title,
        description: dayForm.description,
        url: dayForm.url,
        duration_minutes: Number(dayForm.duration_minutes) || 15,
        published: Boolean(dayForm.published),
      });
      const nextDays = seriesDays.map((item) => (item.day === res.day.day ? res.day : item));
      setSeriesDays(nextDays);
      if (advanceNext && dayForm.day < 30) {
        selectDay(dayForm.day + 1, nextDays);
        setMessage(`${res.day.day}. gün kaydedildi, ${res.day.day + 1}. güne geçildi.`);
      } else {
        setDayForm({...res.day, published: Boolean(res.day.published)});
        setMessage(`${res.day.day}. gün kaydedildi.`);
      }
    });
  }

  async function login(e) {
    e.preventDefault();
    await action(async () => {
      const r = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email, password}),
      });
      const d = await readApiResponse(r);
      if (!r.ok) throw Error(d.error || 'Giriş başarısız');
      saveTokens(d);
      setPassword('');
      await load(d.accessToken);
    });
  }

  async function logout() {
    await action(async () => {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({refreshToken}),
        });
      } finally {
        saveTokens({});
        setConnected(false);
        setLinks([]);
        setUsers([]);
        setBooks([]);
      }
    });
  }

  async function action(fn) {
    setMessage('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!refreshToken || connected) return;
    let cancelled = false;
    (async () => {
      try {
        const access = await refreshAccess(refreshToken);
        if (!cancelled) await load(access);
      } catch {
        if (!cancelled) saveTokens({});
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function field(key, label, type = 'text') {
    return (
      <label>
        {label}
        <input
          type={type}
          required={['title', 'url'].includes(key)}
          value={form[key]}
          maxLength={key === 'title' ? 120 : key === 'category' ? 50 : undefined}
          onChange={(e) =>
            setForm({
              ...form,
              [key]: type === 'number' ? Number(e.target.value) : e.target.value,
            })
          }
        />
      </label>
    );
  }

  return (
    <div className="page admin">
      <header className="top">
        <a href="/" className="wordmark">
          philoshelf<span> / yönetim</span>
        </a>
        {connected && (
          <button onClick={logout} disabled={busy}>
            Çıkış yap
          </button>
        )}
      </header>
      <main>
        <div className="eyebrow">İÇERİK YÖNETİMİ</div>
        <h1>
          Rafını düzenle<span className="title-dot">.</span>
        </h1>
        <p className="bio">Bağlantılarını ve profilini tek bir yerden yönet.</p>
        {message && (
          <p className="notice" role="alert">
            {message}
          </p>
        )}
        {!connected ? (
          <form className="panel login" onSubmit={login}>
            <h2>Yönetici girişi</h2>
            <label>
              E-posta
              <input
                autoComplete="username"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label>
              Şifre
              <input
                autoComplete="current-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy}>
              Giriş yap →
            </button>
          </form>
        ) : (
          <>
            <nav className="tabs admin-tabs" aria-label="Yönetim bölümleri">
              <button
                type="button"
                className={tab === 'links' ? 'selected' : ''}
                onClick={() => {
                  setTab('links');
                  setMessage('');
                }}
              >
                Bağlantılar &amp; Profil
              </button>
              <button
                type="button"
                className={tab === 'series' ? 'selected' : ''}
                onClick={() => {
                  setTab('series');
                  setMessage('');
                }}
              >
                30 Günlük Seri
              </button>
              <button
                type="button"
                className={tab === 'users' ? 'selected' : ''}
                onClick={() => {
                  setTab('users');
                  setMessage('');
                }}
              >
                Katılımcılar ({users.length})
              </button>
              <button type="button" className={tab === 'books' ? 'selected' : ''}
                onClick={()=>{setTab('books');setMessage('');}}>
                Kitap Ağacı ({books.length})
              </button>
              <button type="button" className={tab === "newsletter" ? "selected" : ""} onClick={()=>{setTab("newsletter");setMessage("");}}>Aboneler</button>
            </nav>
            {tab === 'links' ? (
              <div className="admin-grid">
                <section>
                  <form
                    className="panel"
                    onSubmit={(e) => {
                      e.preventDefault();
                      action(async () => {
                        await api('/profile', 'PUT', profile);
                        setMessage('Profil kaydedildi.');
                      });
                    }}
                  >
                    <h2>Profil</h2>
                    <label>
                      İsim
                      <input
                        required
                        maxLength={80}
                        value={profile.name}
                        onChange={(e) => setProfile({...profile, name: e.target.value})}
                      />
                    </label>
                    <label>
                      Kısa açıklama
                      <textarea
                        maxLength={300}
                        value={profile.bio}
                        onChange={(e) => setProfile({...profile, bio: e.target.value})}
                      />
                    </label>
                    <button disabled={busy}>Profili kaydet</button>
                  </form>
                  <form
                    className="panel"
                    onSubmit={(e) => {
                      e.preventDefault();
                      action(async () => {
                        await api('/links' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', form);
                        setForm({...blank});
                        setId(null);
                        await load();
                        setMessage('Bağlantı kaydedildi.');
                      });
                    }}
                  >
                    <h2>{id ? 'Bağlantıyı düzenle' : 'Yeni bağlantı'}</h2>
                    {field('title', 'Başlık')}
                    {field('url', 'Bağlantı adresi', 'url')}
                    <label>
                      Açıklama
                      <textarea
                        maxLength={300}
                        value={form.description}
                        onChange={(e) => setForm({...form, description: e.target.value})}
                      />
                    </label>
                    {field('category', 'Kategori')}
                    {field('position', 'Sıra (küçük sayı önce görünür)', 'number')}
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(form.active)}
                        onChange={(e) => setForm({...form, active: e.target.checked})}
                      />
                      Yayında
                    </label>
                    <div className="actions">
                      <button disabled={busy} className="primary">
                        Kaydet
                      </button>
                      {id && (
                        <button
                          type="button"
                          onClick={() => {
                            setId(null);
                            setForm({...blank});
                          }}
                        >
                          Vazgeç
                        </button>
                      )}
                    </div>
                  </form>
                </section>
                <section className="panel">
                  <h2>
                    Bağlantılar <span className="count">{links.length}</span>
                  </h2>
                  {!links.length && <p className="empty">Henüz bağlantı yok. İlk bağlantını ekle.</p>}
                  {links.map((l) => (
                    <article className="admin-link" key={l.id}>
                      <span className="tag">
                        {l.category} · {l.active ? 'Yayında' : 'Taslak'} · Sıra: {l.position}
                      </span>
                      <h3>{l.title}</h3>
                      <p className="url">{l.url}</p>
                      <div className="actions">
                        <button
                          disabled={busy}
                          onClick={() => {
                            setId(l.id);
                            setForm({...l});
                            window.scrollTo({top: 0, behavior: 'smooth'});
                          }}
                        >
                          Düzenle
                        </button>
                        <button
                          disabled={busy}
                          className="danger"
                          onClick={() => {
                            if (confirm(`“${l.title}” silinsin mi?`)) {
                              action(async () => {
                                await api('/links/' + l.id, 'DELETE');
                                await load();
                              });
                            }
                          }}
                        >
                          Sil
                        </button>
                      </div>
                    </article>
                  ))}
                </section>
              </div>
            ) : tab === 'series' ? (
              <div className="admin-grid">
                <section>
                  <div className="panel">
                    <h2>Seri özeti</h2>
                    <div className="admin-stats">
                      <div className="stat-box">
                        <span>Kayıtlı katılımcı</span>
                        <strong>{seriesStats.userCount}</strong>
                      </div>
                      <div className="stat-box">
                        <span>Tamamlanan gün</span>
                        <strong>{seriesStats.totalCompletions}</strong>
                      </div>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        action(async () => {
                          await api('/series/config', 'PUT', {
                            title: seriesConfig.title,
                            subtitle: seriesConfig.subtitle,
                            duration_minutes: Number(seriesConfig.duration_minutes) || 15,
                          });
                          setMessage('Seri ayarları kaydedildi.');
                        });
                      }}
                    >
                      <label>
                        Seri başlığı
                        <input
                          required
                          maxLength={100}
                          value={seriesConfig.title}
                          onChange={(e) => setSeriesConfig({...seriesConfig, title: e.target.value})}
                        />
                      </label>
                      <label>
                        Seri açıklaması
                        <textarea
                          maxLength={320}
                          value={seriesConfig.subtitle}
                          onChange={(e) => setSeriesConfig({...seriesConfig, subtitle: e.target.value})}
                        />
                      </label>
                      <label>
                        Varsayılan günlük süre (dakika)
                        <input
                          type="number"
                          min={1}
                          max={180}
                          required
                          value={seriesConfig.duration_minutes}
                          onChange={(e) =>
                            setSeriesConfig({...seriesConfig, duration_minutes: Number(e.target.value)})
                          }
                        />
                      </label>
                      <button disabled={busy}>Ayarları kaydet</button>
                    </form>
                  </div>
                </section>
                <section className="panel">
                  <div className="day-nav">
                    <h2>
                      {dayForm.day}. Gün <span className="count">/ 30</span>
                    </h2>
                    <div className="day-nav-btns">
                      <button
                        type="button"
                        disabled={busy || dayForm.day <= 1}
                        onClick={() => selectDay(dayForm.day - 1)}
                      >
                        ← Önceki
                      </button>
                      <button
                        type="button"
                        disabled={busy || dayForm.day >= 30}
                        onClick={() => selectDay(dayForm.day + 1)}
                      >
                        Sonraki →
                      </button>
                    </div>
                  </div>
                  <div className="day-picker" role="listbox" aria-label="30 gün seçimi">
                    {seriesDays.map((item) => {
                      const hasContent = Boolean(item.description || item.url || (item.title && item.title !== `${item.day}. Gün`));
                      return (
                        <button
                          key={item.day}
                          type="button"
                          role="option"
                          aria-selected={selectedDay === item.day}
                          className={[
                            'day-pill',
                            selectedDay === item.day ? 'is-selected' : '',
                            !item.published ? 'is-draft' : '',
                            hasContent ? 'is-filled' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                          onClick={() => selectDay(item.day)}
                        >
                          {String(item.day).padStart(2, '0')}
                          <small>{item.published ? `${item.duration_minutes}dk` : 'Taslak'}</small>
                        </button>
                      );
                    })}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveDay(false);
                    }}
                  >
                    <label>
                      Gün başlığı
                      <input
                        maxLength={120}
                        placeholder={`Örn. ${dayForm.day}. Gün: Sokrates ve Sorgulanan Hayat`}
                        value={dayForm.title}
                        onChange={(e) => setDayForm({...dayForm, title: e.target.value})}
                      />
                    </label>
                    <label>
                      Açıklama / Günün görevi
                      <textarea
                        maxLength={400}
                        placeholder="Bu 15 dakikada ne okunacak, izlenecek veya düşünülecek?"
                        value={dayForm.description}
                        onChange={(e) => setDayForm({...dayForm, description: e.target.value})}
                      />
                    </label>
                    <label>
                      İçerik bağlantısı (opsiyonel)
                      <input
                        type="url"
                        placeholder="https://youtube.com/... veya https://..."
                        value={dayForm.url}
                        onChange={(e) => setDayForm({...dayForm, url: e.target.value})}
                      />
                    </label>
                    <label>
                      Süre (dakika)
                      <input
                        type="number"
                        min={1}
                        max={180}
                        required
                        value={dayForm.duration_minutes}
                        onChange={(e) =>
                          setDayForm({...dayForm, duration_minutes: Number(e.target.value)})
                        }
                      />
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={Boolean(dayForm.published)}
                        onChange={(e) => setDayForm({...dayForm, published: e.target.checked})}
                      />
                      Yayında (kullanıcılar görebilir ve tamamlayabilir)
                    </label>
                    <div className="actions">
                      <button disabled={busy} className="primary">
                        {dayForm.day}. Günü kaydet
                      </button>
                      {dayForm.day < 30 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => saveDay(true)}
                        >
                          Kaydet ve {dayForm.day + 1}. güne geç →
                        </button>
                      )}
                    </div>
                  </form>
                </section>
              </div>
            ) : tab === "newsletter" ? <NewsletterPanel api={api}/> : tab === "books" ? (
              <section className="panel">
                <div className="day-nav">
                  <h2>2027 Kitap Ağacı <span className="count">{books.length}</span></h2>
                  <button type="button" disabled={busy} onClick={()=>action(async ()=>{
                    const result = await api('/books/2027');
                    setBooks(result.books);
                  })}>Yenile</button>
                </div>
                <label>Önerilerde ara
                  <input type="search" placeholder="Kitap, yazar, ad, rumuz veya e-posta" value={bookSearch}
                    onChange={e=>setBookSearch(e.target.value)}/>
                </label>
                {(() => {
                  const query = bookSearch.trim().toLocaleLowerCase('tr');
                  const matches = books.filter(b=>[b.title,b.author,b.name,b.email,b.guest_name,b.reason]
                    .some(value=>value?.toLocaleLowerCase('tr').includes(query)));
                  if (!matches.length) return <p>{books.length ? 'Eşleşen öneri yok.' : 'Henüz kitap önerilmedi.'}</p>;
                  return matches.map(b=><article key={b.id} style={{borderBottom:'1px solid #ccd1c3',paddingBlock:16,overflowWrap:'anywhere'}}>
                    <strong>{b.title} · {b.author}</strong>
                    <p style={{whiteSpace:'pre-wrap'}}>{b.reason || 'Öneri nedeni belirtilmemiş.'}</p>
                    <small>{b.user_id ? `Üye #${b.user_id} · ${b.name} · ${b.email}` :
                      b.guest_name ? `Misafir · ${b.guest_name}` : 'Kimlik bilgisi yok'}
                      {b.created_at && ' · '+formatDate(b.created_at)}</small>
                    <div><button type="button" disabled={busy} onClick={()=>{
                      if (!window.confirm(`“${b.title}” önerisini kalıcı olarak silmek istiyor musun?`)) return;
                      action(async ()=>{
                        const {title,author,reason,created_at} = b;
                        await api(`/books/2027/${b.id}`, 'DELETE', {title,author,reason,created_at});
                        setBooks(list=>list.filter(item=>item.id!==b.id));
                        setMessage('Kitap önerisi silindi.');
                      });
                    }}>Öneriyi sil</button></div>
                  </article>);
                })()}
              </section>
            ) : (
              <section className="panel">
                <div className="day-nav">
                  <h2>
                    Katılımcılar <span className="count">{users.length}</span>
                  </h2>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        await load();
                        setMessage('Katılımcı listesi güncellendi.');
                      })
                    }
                  >
                    Yenile
                  </button>
                </div>

                <div className="users-stats">
                  <div className="stat-box">
                    <span>Toplam katılımcı</span>
                    <strong>{users.length}</strong>
                  </div>
                  <div className="stat-box">
                    <span>Seriye başlayan</span>
                    <strong>{users.filter((u) => u.completed_count > 0).length}</strong>
                  </div>
                  <div className="stat-box">
                    <span>30 günü bitiren</span>
                    <strong>{users.filter((u) => u.completed_count >= 30).length}</strong>
                  </div>
                </div>

                <div className="users-toolbar">
                  <label className="users-search" aria-label="Katılımcı ara">
                    <input
                      type="search"
                      placeholder="Ad veya e-posta ile ara..."
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                    />
                  </label>
                </div>

                <nav className="users-filters" aria-label="Katılımcı filtresi">
                  {[
                    ['all', `Tümü (${users.length})`],
                    ['active', `Devam edenler (${users.filter((u) => u.completed_count > 0 && u.completed_count < 30).length})`],
                    ['done', `Bitirenler (${users.filter((u) => u.completed_count >= 30).length})`],
                    ['none', `Henüz başlamayan (${users.filter((u) => u.completed_count === 0).length})`],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={userFilter === key ? 'selected' : ''}
                      onClick={() => setUserFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </nav>

                {(() => {
                  const q = userQuery.trim().toLowerCase();
                  const visible = users.filter((u) => {
                    if (userFilter === 'active' && (u.completed_count === 0 || u.completed_count >= 30)) return false;
                    if (userFilter === 'done' && u.completed_count < 30) return false;
                    if (userFilter === 'none' && u.completed_count !== 0) return false;
                    if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
                    return true;
                  });
                  if (!visible.length) {
                    return (
                      <p className="empty">
                        {users.length === 0
                          ? 'Henüz kayıtlı katılımcı yok. Kullanıcılar /series sayfasından kayıt oldukça burada listelenecek.'
                          : 'Bu filtre veya arama ile eşleşen katılımcı bulunamadı.'}
                      </p>
                    );
                  }
                  return (
                    <div className="table-wrap">
                      <table className="users-table">
                        <thead>
                          <tr>
                            <th>Katılımcı</th>
                            <th>30 Günlük İlerleme</th>
                            <th>Kayıt / Son Aktivite</th>
                            <th>İşlem</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visible.map((u) => {
                            const pct = Math.round((u.completed_count / 30) * 100);
                            const doneSet = new Set(u.completed_days || []);
                            return (
                              <tr key={u.id}>
                                <td className="user-cell">
                                  <strong>{u.name}</strong>
                                  <span>{u.email}</span>
                                </td>
                                <td className="prog-cell">
                                  <div className="prog-meta">
                                    <strong>
                                      {u.completed_count} / 30 gün
                                    </strong>
                                    <span>%{pct}</span>
                                  </div>
                                  <div className="prog-bar" aria-hidden="true">
                                    <div style={{width: `${pct}%`}} />
                                  </div>
                                  <div
                                    className="mini-dots"
                                    title={
                                      u.completed_days?.length
                                        ? `Tamamlanan günler: ${u.completed_days.join(', ')}`
                                        : 'Henüz tamamlanan gün yok'
                                    }
                                  >
                                    {Array.from({length: 30}, (_, idx) => (
                                      <span
                                        key={idx + 1}
                                        className={`mini-dot${doneSet.has(idx + 1) ? ' is-done' : ''}`}
                                      />
                                    ))}
                                  </div>
                                </td>
                                <td className="date-cell">
                                  {formatDate(u.created_at)}
                                  <small>
                                    Son: {u.last_activity ? formatDate(u.last_activity) : 'Yok'}
                                  </small>
                                </td>
                                <td>
                                  <div className="row-actions">
                                    {u.completed_count > 0 && (
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => {
                                          if (confirm(`“${u.name}” kullanıcısının 30 günlük ilerlemesi sıfırlansın mı?`)) {
                                            action(async () => {
                                              await api(`/users/${u.id}/progress`, 'DELETE');
                                              await load();
                                              setMessage(`${u.name} için ilerleme sıfırlandı.`);
                                            });
                                          }
                                        }}
                                      >
                                        Sıfırla
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={busy}
                                      className="danger"
                                      onClick={() => {
                                        if (confirm(`“${u.name}” (${u.email}) hesabı tamamen silinsin mi?`)) {
                                          action(async () => {
                                            await api(`/users/${u.id}`, 'DELETE');
                                            await load();
                                            setMessage(`${u.name} hesabı silindi.`);
                                          });
                                        }
                                      }}
                                    >
                                      Sil
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </section>
            )}
          </>
        )}
      </main>
      <footer>Philoshelf · Yönetim paneli</footer>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
