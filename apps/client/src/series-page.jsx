import React, {useEffect, useMemo, useRef, useState} from 'react';
import {PlatformIcon} from './platform-icon.jsx';
import {ProgressTree, getPhaseStats, getTreeStage} from './progress-tree.jsx';
import {buildShareCaption, renderShareCardBlob} from './share-tree.js';
import './series.css';

const USER_REFRESH_KEY = 'philoshelf.user.refresh';

async function readJson(response) {
  const text = await response.text();
  if (!text.trim()) throw new Error('Sunucudan yanıt alınamadı.');
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Beklenmeyen sunucu yanıtı.');
  }
  return data;
}

function computeStreaks(completedSet, totalDays = 30) {
  let longest = 0;
  let run = 0;
  let highestDay = 0;
  for (let d = 1; d <= totalDays; d++) {
    if (completedSet.has(d)) {
      run += 1;
      highestDay = d;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }
  let current = 0;
  for (let d = highestDay; d >= 1; d--) {
    if (completedSet.has(d)) current += 1;
    else break;
  }
  return {current, longest};
}

function formatDuration(minutes) {
  if (minutes < 60) return {primary: `${minutes} dk`, secondary: null};
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  const secondary = rem ? `${hours} sa ${rem} dk` : `${hours} saat`;
  return {primary: `${minutes} dk`, secondary};
}

function hostnameLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'İçeriği aç';
  }
}

export function SeriesPage({onNavigateHome}) {
  const [config, setConfig] = useState({
    title: '15 Dakikalık Seri',
    subtitle: '30 gün boyunca her gün 15 dakika. Düzenli okuma ve düşünme yolculuğunu adım adım takip et.',
    duration_minutes: 15,
    total_days: 30,
  });
  const [days, setDays] = useState([]);
  const [user, setUser] = useState(null);
  const [progress, setProgress] = useState([]);
  const [accessToken, setAccessToken] = useState('');
  const [refreshToken, setRefreshToken] = useState(() => localStorage.getItem(USER_REFRESH_KEY) || '');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDay, setSelectedDay] = useState(1);
  const [filter, setFilter] = useState('all');
  const [busyDay, setBusyDay] = useState(null);
  const [toast, setToast] = useState('');

  const [authModal, setAuthModal] = useState(null); // null | 'login' | 'register'
  const [authForm, setAuthForm] = useState({name: '', email: '', password: ''});
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [pendingDay, setPendingDay] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareFormat, setShareFormat] = useState('story'); // 'story' | 'square'
  const [sharePreviewUrl, setSharePreviewUrl] = useState('');
  const [shareBlob, setShareBlob] = useState(null);
  const [shareBusy, setShareBusy] = useState(false);

  const spotlightRef = useRef(null);
  const toastTimerRef = useRef(null);

  function showToast(text) {
    setToast(text);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 3200);
  }

  function saveSession(next) {
    setAccessToken(next.accessToken || '');
    setRefreshToken(next.refreshToken || '');
    if (next.user !== undefined) setUser(next.user);
    if (next.refreshToken) localStorage.setItem(USER_REFRESH_KEY, next.refreshToken);
    else localStorage.removeItem(USER_REFRESH_KEY);
  }

  async function refreshUserToken(currentRefresh = refreshToken) {
    if (!currentRefresh) return null;
    const res = await fetch('/api/auth/refresh', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({refreshToken: currentRefresh}),
    });
    const data = await readJson(res);
    if (!res.ok) {
      saveSession({accessToken: '', refreshToken: '', user: null});
      setProgress([]);
      return null;
    }
    saveSession({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    return data.accessToken;
  }

  async function authedFetch(url, options = {}, tokenOverride = accessToken) {
    const send = (token) =>
      fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? {Authorization: `Bearer ${token}`} : {}),
          ...(options.headers || {}),
        },
      });

    let res = await send(tokenOverride);
    if (res.status === 401 && refreshToken) {
      const nextToken = await refreshUserToken(refreshToken);
      if (nextToken) res = await send(nextToken);
    }
    return res;
  }

  async function loadSeries() {
    setError('');
    setLoading(true);
    try {
      let token = accessToken;
      if (!token && refreshToken) {
        token = await refreshUserToken(refreshToken);
      }
      const res = await fetch('/api/series', {
        headers: token ? {Authorization: `Bearer ${token}`} : {},
      });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || 'Seri yüklenemedi.');
      setConfig(data.config);
      setDays(data.days);
      setUser(data.user);
      setProgress(data.progress || []);

      const doneSet = new Set((data.progress || []).map((item) => item.day));
      const nextOpen =
        data.days.find((d) => d.published && !doneSet.has(d.day)) ||
        data.days[data.days.length - 1] ||
        {day: 1};
      setSelectedDay(nextOpen.day);
    } catch (err) {
      setError(err.message || 'Seri şu anda yüklenemiyor.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSeries();
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    document.title = `${config.title || '15 Dakikalık Seri'} · Philoshelf`;
  }, [config.title]);

  useEffect(() => {
    if (!authModal && !shareOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setAuthModal(null);
        setPendingDay(null);
        setShareOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModal, shareOpen]);

  const completedMap = useMemo(() => {
    const map = new Map();
    for (const item of progress) map.set(item.day, item.completed_at);
    return map;
  }, [progress]);

  const totalDays = config.total_days || 30;
  const completedCount = completedMap.size;
  const percentage = Math.round((completedCount / totalDays) * 100);
  const streaks = useMemo(() => computeStreaks(completedMap, totalDays), [completedMap, totalDays]);
  const treeStage = useMemo(() => getTreeStage(completedCount), [completedCount]);
  const phaseStats = useMemo(() => getPhaseStats(completedMap), [completedMap]);

  const totalMinutes = useMemo(() => {
    return days.reduce((sum, item) => sum + (completedMap.has(item.day) ? item.duration_minutes || 15 : 0), 0);
  }, [days, completedMap]);

  const completedDayNumbers = useMemo(() => [...completedMap.keys()].sort((a, b) => a - b), [completedMap]);

  useEffect(() => {
    if (!shareOpen) return;
    let active = true;
    let createdUrl = '';
    setShareBusy(true);
    renderShareCardBlob({
      format: shareFormat,
      seriesTitle: config.title || '15 Dakikalık Seri',
      userName: user?.name || '',
      completedDays: completedDayNumbers,
      totalDays,
      streak: streaks.current,
      totalMinutes,
    })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setShareBlob(blob);
        setSharePreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return createdUrl;
        });
      })
      .catch(() => {
        if (active) showToast('Paylaşım kartı oluşturulamadı.');
      })
      .finally(() => {
        if (active) setShareBusy(false);
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [shareOpen, shareFormat, config.title, user?.name, completedDayNumbers, totalDays, streaks.current, totalMinutes]);

  function downloadSharePng() {
    if (!shareBlob) return;
    const url = URL.createObjectURL(shareBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `philoshelf-agacim-${shareFormat === 'story' ? 'hikaye' : 'kare'}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Görsel indirildi ✓');
  }

  async function nativeShareTree() {
    if (!shareBlob) return;
    const fileName = `philoshelf-agacim-${shareFormat === 'story' ? 'hikaye' : 'kare'}.png`;
    const file = new File([shareBlob], fileName, {type: 'image/png'});
    const caption = buildShareCaption({
      seriesTitle: config.title || '15 Dakikalık Seri',
      completedCount,
      totalDays,
      totalMinutes,
      streak: streaks.current,
    });
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      try {
        await navigator.share({
          title: `${config.title || '15 Dakikalık Seri'} · Philoshelf`,
          text: caption,
          files: [file],
        });
        showToast('Paylaşıldı ✓');
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    downloadSharePng();
  }

  async function copyShareCaption() {
    const caption = buildShareCaption({
      seriesTitle: config.title || '15 Dakikalık Seri',
      completedCount,
      totalDays,
      totalMinutes,
      streak: streaks.current,
    });
    try {
      await navigator.clipboard.writeText(caption);
      showToast('Paylaşım metni kopyalandı ✓');
    } catch {
      showToast('Metin kopyalanamadı.');
    }
  }

  const durationText = formatDuration(totalMinutes);

  const nextUpDay = useMemo(() => {
    const found = days.find((item) => item.published && !completedMap.has(item.day));
    return found ? found.day : null;
  }, [days, completedMap]);

  const hasDraftDays = useMemo(() => days.some((item) => !item.published), [days]);

  const activeDay = useMemo(
    () => days.find((item) => item.day === selectedDay) || days[0] || null,
    [days, selectedDay]
  );

  const filteredDays = useMemo(() => {
    if (filter === 'done') return days.filter((d) => completedMap.has(d.day));
    if (filter === 'remaining') return days.filter((d) => !completedMap.has(d.day));
    return days;
  }, [days, filter, completedMap]);

  async function toggleDay(dayItem, tokenOverride = accessToken) {
    if (!dayItem || !dayItem.published) return;
    if (!user && !tokenOverride) {
      setPendingDay(dayItem.day);
      setAuthError('');
      setAuthModal('login');
      return;
    }

    const willComplete = !completedMap.has(dayItem.day);
    setBusyDay(dayItem.day);
    try {
      const res = await authedFetch(
        `/api/series/progress/${dayItem.day}`,
        {
          method: 'PUT',
          body: JSON.stringify({completed: willComplete}),
        },
        tokenOverride
      );
      const data = await readJson(res);
      if (res.status === 401) {
        saveSession({accessToken: '', refreshToken: '', user: null});
        setProgress([]);
        setPendingDay(dayItem.day);
        setAuthError('Devam etmek için tekrar giriş yap.');
        setAuthModal('login');
        return;
      }
      if (!res.ok) throw new Error(data.error || 'İlerleme kaydedilemedi.');
      setProgress(data.progress || []);
      if (willComplete) {
        const nextCount = (data.progress || []).length;
        if (nextCount >= totalDays) {
          showToast('30 günlük seriyi tamamladın ✳');
        } else {
          showToast(`${dayItem.day}. gün tamamlandı ✓`);
        }
      } else {
        showToast(`${dayItem.day}. gün işareti kaldırıldı.`);
      }
    } catch (err) {
      showToast(err.message || 'Bir sorun oluştu.');
    } finally {
      setBusyDay(null);
    }
  }

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      const endpoint = authModal === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        authModal === 'register'
          ? {name: authForm.name.trim(), email: authForm.email.trim(), password: authForm.password}
          : {email: authForm.email.trim(), password: authForm.password};

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || 'İşlem tamamlanamadı.');

      saveSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        user: data.user,
      });
      setAuthForm({name: '', email: '', password: ''});
      setAuthModal(null);

      // Load user's existing progress from server
      const progRes = await fetch('/api/series/progress', {
        headers: {Authorization: `Bearer ${data.accessToken}`},
      });
      const progData = await readJson(progRes);
      const loadedProgress = progRes.ok ? progData.progress || [] : [];
      setProgress(loadedProgress);

      const targetDayNum = pendingDay;
      setPendingDay(null);

      if (targetDayNum) {
        const alreadyDone = loadedProgress.some((p) => p.day === targetDayNum);
        const dayObj = days.find((d) => d.day === targetDayNum);
        if (dayObj && dayObj.published && !alreadyDone) {
          const markRes = await fetch(`/api/series/progress/${targetDayNum}`, {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${data.accessToken}`,
            },
            body: JSON.stringify({completed: true}),
          });
          if (markRes.ok) {
            const marked = await readJson(markRes);
            setProgress(marked.progress || []);
            showToast(`Hoş geldin ${data.user.name} · ${targetDayNum}. gün tamamlandı ✓`);
            return;
          }
        }
      }

      const doneSet = new Set(loadedProgress.map((p) => p.day));
      const nextOpen = days.find((d) => d.published && !doneSet.has(d.day));
      if (nextOpen) setSelectedDay(nextOpen.day);
      showToast(`Hoş geldin, ${data.user.name}.`);
    } catch (err) {
      setAuthError(err.message || 'Giriş yapılamadı.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    try {
      if (refreshToken) {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({refreshToken}),
        });
      }
    } finally {
      saveSession({accessToken: '', refreshToken: '', user: null});
      setProgress([]);
      setConfirmReset(false);
      showToast('Oturum kapatıldı.');
    }
  }

  async function handleResetProgress() {
    setBusyDay('reset');
    try {
      const res = await authedFetch('/api/series/progress', {method: 'DELETE'});
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || 'Sıfırlanamadı.');
      setProgress([]);
      setSelectedDay(1);
      setConfirmReset(false);
      showToast('Seri ilerlemesi sıfırlandı.');
    } catch (err) {
      showToast(err.message || 'İlerleme sıfırlanamadı.');
    } finally {
      setBusyDay(null);
    }
  }

  function focusDay(dayNum, scrollToSpotlight = false) {
    setSelectedDay(dayNum);
    if (scrollToSpotlight && spotlightRef.current) {
      spotlightRef.current.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }
  }

  return (
    <div className="link-site series-site">
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />

      <div className="series-shell">
        <header className="series-topbar">
          <a
            href="/"
            className="series-back"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
          >
            <span className="mini-mark" aria-hidden="true">p</span>
            <span>← Philoshelf</span>
          </a>

          <div className="series-auth-bar">
            {user ? (
              <>
                <a href="/profil" aria-label="Hesabım" className="user-pill" title={user.email}>
                  <span className="user-initial" aria-hidden="true">
                    {user.name.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="user-name">{user.name}</span>
                </a>
                <button type="button" className="btn-ghost" onClick={handleLogout}>
                  Çıkış
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setAuthError('');
                    setAuthModal('login');
                  }}
                >
                  Giriş yap
                </button>
                <button
                  type="button"
                  className="btn-solid"
                  onClick={() => {
                    setAuthError('');
                    setAuthModal('register');
                  }}
                >
                  Kayıt ol
                </button>
              </>
            )}
          </div>
        </header>

        <main className="series-main">
          <section className="series-hero">
            <p className="kicker">
              {totalDays} GÜNLÜK YOLCULUK · GÜNDE {config.duration_minutes} DAKİKA
            </p>
            <h1>
              {config.title}
              <span>.</span>
            </h1>
            <p className="series-subtitle">{config.subtitle}</p>
          </section>

          {toast && (
            <div className="series-toast" role="status" aria-live="polite">
              {toast}
            </div>
          )}

          {error ? (
            <div className="status" role="alert">
              <h2>Birazdan tekrar buluşalım.</h2>
              <p>{error}</p>
              <button type="button" onClick={loadSeries}>
                Tekrar dene ↗
              </button>
            </div>
          ) : loading ? (
            <div className="series-loading" role="status" aria-label="Seri yükleniyor">
              <div className="skeleton skeleton-overview" />
              <div className="skeleton skeleton-map" />
            </div>
          ) : (
            <>
              {/* Progress Dashboard */}
              <section className="progress-card" aria-label="Seri ilerleme özeti">
                <div className="progress-top">
                  <div>
                    <span className="micro-label">GENEL İLERLEME</span>
                    <div className="progress-headline">
                      <strong>%{percentage}</strong>
                      <span>
                        {completedCount === 0
                          ? 'İlk 15 dakikaya hazır mısın?'
                          : completedCount === totalDays
                          ? 'Tüm günler tamamlandı!'
                          : `${completedCount} / ${totalDays} gün tamamlandı`}
                      </span>
                    </div>
                  </div>
                  {nextUpDay && (
                    <button
                      type="button"
                      className="next-chip"
                      onClick={() => focusDay(nextUpDay, true)}
                    >
                      Sıradaki: {nextUpDay}. Gün →
                    </button>
                  )}
                </div>

                <div
                  className="progress-track"
                  role="progressbar"
                  aria-valuenow={percentage}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${totalDays} günün ${completedCount} günü tamamlandı`}
                >
                  <div className="progress-fill" style={{width: `${percentage}%`}} />
                  <span className="milestone" style={{left: '33.33%'}} aria-hidden="true" />
                  <span className="milestone" style={{left: '66.66%'}} aria-hidden="true" />
                </div>

                <div className="metrics-grid">
                  <div className="metric">
                    <span className="metric-label">Tamamlanan</span>
                    <strong className="metric-value">
                      {completedCount}
                      <small> / {totalDays}</small>
                    </strong>
                  </div>
                  <div className="metric">
                    <span className="metric-label">İlerleme</span>
                    <strong className="metric-value">%{percentage}</strong>
                  </div>
                  <div className="metric">
                    <span className="metric-label">Seri (Streak)</span>
                    <strong className="metric-value">
                      {streaks.current}
                      <small> gün</small>
                    </strong>
                    {streaks.longest > streaks.current && (
                      <span className="metric-sub">En uzun: {streaks.longest} gün</span>
                    )}
                  </div>
                  <div className="metric">
                    <span className="metric-label">Toplam Süre</span>
                    <strong className="metric-value">{durationText.primary}</strong>
                    {durationText.secondary && (
                      <span className="metric-sub">{durationText.secondary}</span>
                    )}
                  </div>
                </div>

                {!user && (
                  <div className="guest-callout">
                    <p>
                      İlerlemeni hesabında saklamak ve kaldığın günden devam etmek için giriş yap.
                    </p>
                    <button
                      type="button"
                      className="btn-solid"
                      onClick={() => {
                        setAuthError('');
                        setAuthModal('register');
                      }}
                    >
                      Hesap oluştur →
                    </button>
                  </div>
                )}

                {user && completedCount === totalDays && (
                  <div className="complete-banner">
                    <span>✳</span>
                    <p>
                      30 günlük yolculuğu tamamladın! Toplam {totalMinutes} dakikalık düzenli
                      birikim oluşturdun.
                    </p>
                  </div>
                )}
              </section>

              {/* 30-Leaf Botanical Progress Tree & Phase Stats */}
              <section className="tree-card" aria-label="İlerleme ağacın ve istatistikler">
                <div className="tree-card-head">
                  <div>
                    <span className="micro-label">İLERLEME AĞACIN</span>
                    <div className="tree-stage-row">
                      <h2>{treeStage.name}</h2>
                      <span className="tree-stage-pill">{completedCount} / {totalDays} yaprak</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-share-tree"
                    onClick={() => setShareOpen(true)}
                  >
                    Ağacını paylaş ↗
                  </button>
                </div>

                <div className="tree-layout">
                  <div className="tree-canvas-wrap">
                    <ProgressTree
                      completedSet={completedMap}
                      selectedDay={activeDay?.day}
                      onSelectDay={(dayNum) => focusDay(dayNum, true)}
                    />
                    <span className="tree-hint">Bir yaprağa tıklayarak o güne gidebilirsin</span>
                  </div>

                  <div className="tree-stats-side">
                    <p className="tree-stage-summary">{treeStage.summary}</p>

                    <div className="phase-list">
                      {phaseStats.map((phase) => (
                        <div className="phase-item" key={phase.label}>
                          <div className="phase-head">
                            <strong>{phase.label}</strong>
                            <span>{phase.range}</span>
                            <b>{phase.done}/10</b>
                          </div>
                          <div className="phase-bar" aria-hidden="true">
                            <div
                              className={phase.done === 10 ? 'is-complete' : ''}
                              style={{width: `${phase.pct}%`}}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="milestone-row">
                      {[10, 20, 30].map((m) => {
                        const unlocked = completedCount >= m;
                        return (
                          <span
                            key={m}
                            className={`milestone-pill${unlocked ? ' is-unlocked' : ''}`}
                          >
                            {unlocked ? '✿' : '○'} {m}. Gün
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>

              {/* 30-Day Visual Progress Map */}
              <section className="series-section" aria-label="30 günlük ilerleme haritası">
                <div className="section-label">
                  <span>30 GÜNLÜK HARİTA</span>
                  <span aria-hidden="true">↘</span>
                </div>

                <div className="map-legend" aria-hidden="true">
                  <span>
                    <i className="legend-dot is-done" /> Tamamlandı
                  </span>
                  <span>
                    <i className="legend-dot is-next" /> Sıradaki
                  </span>
                  <span>
                    <i className="legend-dot is-open" /> Açık
                  </span>
                  {hasDraftDays && (
                    <span>
                      <i className="legend-dot is-locked" /> Yakında
                    </span>
                  )}
                </div>

                <div className="day-map" role="grid" aria-label="30 gün">
                  {days.map((item) => {
                    const done = completedMap.has(item.day);
                    const isNext = nextUpDay === item.day;
                    const isSelected = activeDay?.day === item.day;
                    const locked = !item.published;
                    return (
                      <button
                        key={item.day}
                        type="button"
                        className={[
                          'day-tile',
                          done ? 'is-done' : '',
                          isNext ? 'is-next' : '',
                          isSelected ? 'is-selected' : '',
                          locked ? 'is-locked' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        aria-pressed={isSelected}
                        aria-label={`${item.day}. gün${item.title && item.title !== `${item.day}. Gün` ? ': ' + item.title : ''} — ${
                          locked ? 'Yakında' : done ? 'Tamamlandı' : isNext ? 'Sıradaki gün' : 'Tamamlanmadı'
                        }`}
                        onClick={() => focusDay(item.day)}
                      >
                        <span className="day-tile-status" aria-hidden="true">
                          {locked ? '·' : done ? '✓' : isNext ? '●' : ''}
                        </span>
                        <span className="day-tile-num">{String(item.day).padStart(2, '0')}</span>
                        <span className="day-tile-meta">
                          {locked ? 'yakında' : `${item.duration_minutes} dk`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Selected Day Spotlight */}
              {activeDay && (
                <section
                  ref={spotlightRef}
                  className="spotlight-card"
                  aria-label={`${activeDay.day}. gün detayı`}
                >
                  <div className="spotlight-head">
                    <div className="spotlight-badges">
                      <span className="day-badge">
                        GÜN {String(activeDay.day).padStart(2, '0')} / {totalDays}
                      </span>
                      <span className="duration-badge">{activeDay.duration_minutes} dk</span>
                      {!activeDay.published ? (
                        <span className="state-badge is-locked">Yakında</span>
                      ) : completedMap.has(activeDay.day) ? (
                        <span className="state-badge is-done">Tamamlandı ✓</span>
                      ) : nextUpDay === activeDay.day ? (
                        <span className="state-badge is-next">Sıradaki gün</span>
                      ) : null}
                    </div>
                    <div className="spotlight-pager">
                      <button
                        type="button"
                        disabled={activeDay.day <= 1}
                        onClick={() => focusDay(activeDay.day - 1)}
                        aria-label="Önceki gün"
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        disabled={activeDay.day >= totalDays}
                        onClick={() => focusDay(activeDay.day + 1)}
                        aria-label="Sonraki gün"
                      >
                        →
                      </button>
                    </div>
                  </div>

                  {!activeDay.published ? (
                    <div className="spotlight-locked">
                      <h2>{activeDay.day}. Gün yakında açılacak.</h2>
                      <p>Bu günün içeriği hazırlanıyor. Yayına girdiğinde burada görünecek.</p>
                    </div>
                  ) : (
                    <>
                      <h2>{activeDay.title || `${activeDay.day}. Gün`}</h2>
                      <p className="spotlight-desc">
                        {activeDay.description ||
                          `Bugün kendine ${activeDay.duration_minutes} dakika ayır. Bitirdiğinde günü tamamlandı olarak işaretle.`}
                      </p>

                      {activeDay.url && (
                        <a
                          className="spotlight-link"
                          href={activeDay.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <PlatformIcon url={activeDay.url} />
                          <div className="spotlight-link-copy">
                            <strong>Günün içeriğini aç</strong>
                            <span>{hostnameLabel(activeDay.url)}</span>
                          </div>
                          <span className="destination-arrow" aria-hidden="true">
                            ↗
                          </span>
                        </a>
                      )}

                      <div className="spotlight-actions">
                        <button
                          type="button"
                          disabled={busyDay === activeDay.day}
                          className={
                            completedMap.has(activeDay.day) ? 'btn-completed' : 'btn-complete'
                          }
                          onClick={() => toggleDay(activeDay)}
                        >
                          {busyDay === activeDay.day
                            ? 'Kaydediliyor...'
                            : !user
                            ? 'Tamamlamak için giriş yap'
                            : completedMap.has(activeDay.day)
                            ? 'Tamamlandı ✓  (İşareti kaldır)'
                            : `${activeDay.day}. Günü tamamla ✓`}
                        </button>
                      </div>
                    </>
                  )}
                </section>
              )}

              {/* Day-by-Day List */}
              <section className="series-section" aria-label="Gün gün seri listesi">
                <div className="section-label">
                  <span>GÜN GÜN SERİ</span>
                  <span aria-hidden="true">↘</span>
                </div>

                <nav className="filters" aria-label="Gün filtresi">
                  <button
                    type="button"
                    aria-pressed={filter === 'all'}
                    onClick={() => setFilter('all')}
                  >
                    Tümü ({days.length})
                  </button>
                  <button
                    type="button"
                    aria-pressed={filter === 'remaining'}
                    onClick={() => setFilter('remaining')}
                  >
                    Kalanlar ({days.length - completedCount})
                  </button>
                  <button
                    type="button"
                    aria-pressed={filter === 'done'}
                    onClick={() => setFilter('done')}
                  >
                    Tamamlananlar ({completedCount})
                  </button>
                </nav>

                {filteredDays.length === 0 ? (
                  <div className="status list-empty">
                    <p>
                      {filter === 'done'
                        ? 'Henüz tamamlanan gün yok. İlk 15 dakikanı işaretleyerek başla.'
                        : 'Tüm günler tamamlandı! Harika bir seri.'}
                    </p>
                  </div>
                ) : (
                  <div className="day-list">
                    {filteredDays.map((item) => {
                      const done = completedMap.has(item.day);
                      const locked = !item.published;
                      const isSelected = activeDay?.day === item.day;
                      return (
                        <article
                          key={item.day}
                          className={[
                            'day-row',
                            done ? 'is-done' : '',
                            locked ? 'is-locked' : '',
                            isSelected ? 'is-selected' : '',
                          ]
                            .filter(Boolean)
                            .join(' ')}
                        >
                          <button
                            type="button"
                            className={['check-circle', done ? 'is-done' : ''].filter(Boolean).join(' ')}
                            disabled={locked || busyDay === item.day}
                            aria-label={
                              locked
                                ? `${item.day}. gün yakında`
                                : done
                                ? `${item.day}. gün tamamlandı işaretini kaldır`
                                : `${item.day}. günü tamamla`
                            }
                            onClick={() => toggleDay(item)}
                          >
                            {done ? '✓' : ''}
                          </button>

                          <button
                            type="button"
                            className="day-row-body"
                            onClick={() => focusDay(item.day, true)}
                          >
                            <span className="day-row-kicker">
                              GÜN {String(item.day).padStart(2, '0')} · {item.duration_minutes} DK
                              {locked ? ' · YAKINDA' : ''}
                            </span>
                            <h3>
                              {locked ? `${item.day}. Gün — Yakında` : item.title || `${item.day}. Gün`}
                            </h3>
                            {!locked && item.description && <p>{item.description}</p>}
                          </button>

                          {!locked && item.url && (
                            <a
                              className="day-row-ext"
                              href={item.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${item.day}. gün bağlantısını yeni sekmede aç`}
                            >
                              ↗
                            </a>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}

                {user && completedCount > 0 && (
                  <div className="reset-bar">
                    {!confirmReset ? (
                      <button
                        type="button"
                        className="reset-trigger"
                        onClick={() => setConfirmReset(true)}
                      >
                        İlerlemeyi sıfırla
                      </button>
                    ) : (
                      <div className="reset-confirm">
                        <span>Tüm işaretlerin silinsin mi?</span>
                        <button
                          type="button"
                          className="reset-yes"
                          disabled={busyDay === 'reset'}
                          onClick={handleResetProgress}
                        >
                          Evet, sıfırla
                        </button>
                        <button
                          type="button"
                          className="reset-no"
                          onClick={() => setConfirmReset(false)}
                        >
                          Vazgeç
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          <footer className="profile-footer">
            <span className="footer-line" />
            <p>
              HER GÜN 15 DAKİKA <span aria-hidden="true">✳</span>
            </p>
            <span className="footer-line" />
          </footer>
        </main>
      </div>

      {/* Auth Modal */}
      {authModal && (
        <div
          className="auth-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setAuthModal(null);
              setPendingDay(null);
            }
          }}
        >
          <div
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
          >
            <button
              type="button"
              className="auth-close"
              aria-label="Kapat"
              onClick={() => {
                setAuthModal(null);
                setPendingDay(null);
              }}
            >
              ×
            </button>

            <p className="kicker">PHİLOSHELF SERİ HESABI</p>
            <h2 id="auth-modal-title">
              {authModal === 'register' ? 'Yolculuğa başla.' : 'Kaldığın yerden devam et.'}
            </h2>
            <p className="auth-copy">
              {authModal === 'register'
                ? '30 günlük ilerlemeni tüm cihazlarında güvenle sakla.'
                : 'Hesabına giriş yap ve 30 günlük haritanı güncelle.'}
            </p>

            <div className="auth-switch" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={authModal === 'login'}
                onClick={() => {
                  setAuthError('');
                  setAuthModal('login');
                }}
              >
                Giriş yap
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={authModal === 'register'}
                onClick={() => {
                  setAuthError('');
                  setAuthModal('register');
                }}
              >
                Hesap oluştur
              </button>
            </div>

            {authError && (
              <p className="auth-error" role="alert">
                {authError}
              </p>
            )}

            <form className="auth-form" onSubmit={handleAuthSubmit}>
              {authModal === 'register' && (
                <label>
                  Adın
                  <input
                    type="text"
                    required
                    maxLength={80}
                    autoComplete="name"
                    placeholder="Örn. Deniz"
                    value={authForm.name}
                    onChange={(e) => setAuthForm({...authForm, name: e.target.value})}
                  />
                </label>
              )}
              <label>
                E-posta
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="ornek@eposta.com"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({...authForm, email: e.target.value})}
                />
              </label>
              <label>
                Şifre
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete={authModal === 'register' ? 'new-password' : 'current-password'}
                  placeholder="En az 8 karakter"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({...authForm, password: e.target.value})}
                />
              </label>
              <button type="submit" className="btn-complete auth-submit" disabled={authBusy}>
                {authBusy
                  ? 'Bekleniyor...'
                  : authModal === 'register'
                  ? 'Hesap oluştur ve başla →'
                  : 'Giriş yap →'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Share Progress Tree Modal */}
      {shareOpen && (
        <div
          className="auth-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShareOpen(false);
          }}
        >
          <div
            className="auth-modal share-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="share-modal-title"
          >
            <button
              type="button"
              className="auth-close"
              aria-label="Kapat"
              onClick={() => setShareOpen(false)}
            >
              ×
            </button>

            <p className="kicker">AĞACINI PAYLAŞ</p>
            <h2 id="share-modal-title">İlerlemeni kart olarak paylaş.</h2>

            <div className="auth-switch" role="tablist" aria-label="Kart boyutu">
              <button
                type="button"
                role="tab"
                aria-selected={shareFormat === 'story'}
                onClick={() => setShareFormat('story')}
              >
                Hikaye (9:16)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={shareFormat === 'square'}
                onClick={() => setShareFormat('square')}
              >
                Kare (1:1)
              </button>
            </div>

            <div className={`share-preview-frame is-${shareFormat}`}>
              {shareBusy || !sharePreviewUrl ? (
                <div className="share-preview-loading">Kart hazırlanıyor...</div>
              ) : (
                <img
                  src={sharePreviewUrl}
                  alt={`Philoshelf ilerleme ağacı ${shareFormat === 'story' ? 'hikaye' : 'kare'} kartı önizlemesi`}
                />
              )}
            </div>

            <div className="share-actions">
              <button
                type="button"
                className="btn-complete"
                disabled={shareBusy || !shareBlob}
                onClick={nativeShareTree}
              >
                Paylaş ↗
              </button>
              <button
                type="button"
                className="btn-completed"
                disabled={shareBusy || !shareBlob}
                onClick={downloadSharePng}
              >
                PNG İndir ↓
              </button>
            </div>

            <button type="button" className="share-copy-btn" onClick={copyShareCaption}>
              Paylaşım metnini kopyala
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
