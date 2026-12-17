import { lazy, Suspense, useMemo, useRef, useState } from 'react';
import Header from './components/Header';
import Player from './components/Player';
import Sidebar from './components/Sidebar';
import Footer from './components/Footer';
import { useLibrary } from './hooks/useLibrary';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useHashRoute } from './hooks/useHashRoute';
import { api } from './lib/api';
import { isVideo, matchesQuery, topTags } from './lib/video';

// The admin panel is only downloaded when someone opens it.
const Admin = lazy(() => import('./admin/Admin'));

const isVideoList = (v) => Array.isArray(v) && v.every(isVideo);
const isIdList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');

export default function App() {
  const [route, navigate] = useHashRoute();
  const library = useLibrary();
  const [customReels, setCustomReels] = useLocalStorage('customReels', [], isVideoList);
  const [favorites, setFavorites] = useLocalStorage('favorites', [], isIdList);

  const [currentVideo, setCurrentVideo] = useState(null);
  const [playToggle, setPlayToggle] = useState(0);
  const [showPlayer, setShowPlayer] = useState(true);
  const [showFooter, setShowFooter] = useState(false);
  const [activeTab, setActiveTab] = useState('library'); // library | favorites | personal | add
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const videoRef = useRef(null);

  const editingVideo = editingId ? customReels.find((v) => v.id === editingId) || null : null;
  const tags = useMemo(() => topTags([...library.videos, ...customReels]), [library.videos, customReels]);

  const list = useMemo(() => {
    if (query.trim()) {
      const personal = customReels.filter((v) => matchesQuery(v, query));
      const library_ = library.videos.filter((v) => !personal.some((p) => p.url === v.url) && matchesQuery(v, query));
      return { isSearch: true, personal, library: library_ };
    }
    if (activeTab === 'favorites') {
      return { isSearch: false, data: [...library.videos, ...customReels].filter((v) => favorites.includes(v.id)) };
    }
    if (activeTab === 'personal') return { isSearch: false, data: customReels };
    return { isSearch: false, data: library.videos };
  }, [query, activeTab, library.videos, customReels, favorites]);

  const selectVideo = (video) => {
    setShowPlayer(true);
    if (currentVideo?.id === video.id) {
      setPlayToggle((n) => n + 1);
      return;
    }
    setCurrentVideo(video);
  };

  const toggleFavorite = (id) => setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const changeTab = (tab) => {
    setActiveTab(tab);
    if (tab !== 'add') setEditingId(null);
  };

  const saveVideo = (fields) => {
    if (editingId) {
      setCustomReels((prev) => prev.map((v) => (v.id === editingId ? { ...v, ...fields } : v)));
      if (currentVideo?.id === editingId) setCurrentVideo((v) => ({ ...v, ...fields }));
      setEditingId(null);
    } else {
      setCustomReels((prev) => [{ id: `custom-${Date.now()}`, ...fields, isCustom: true }, ...prev]);
    }
    setActiveTab('personal');
  };

  const startEdit = (video) => {
    setEditingId(video.id);
    setActiveTab('add');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setActiveTab('personal');
  };

  const deleteVideo = (id) => {
    setCustomReels((prev) => prev.filter((v) => v.id !== id));
    if (currentVideo?.id === id) setCurrentVideo(null);
  };

  const submitToLibrary = async () => {
    if (!window.confirm(`Soumettre ${customReels.length} vidéos à la bibliothèque publique ? Elles seront vérifiées avant publication.`)) return;
    const results = await Promise.allSettled(customReels.map((v) => api.submitVideo(v)));
    const sent = results.filter((r) => r.status === 'fulfilled').length;
    const reasons = [...new Set(results.filter((r) => r.status === 'rejected').map((r) => r.reason?.message))];
    alert(`Soumission terminée !\nEnvoyées : ${sent}\nRefusées / déjà présentes : ${results.length - sent}${reasons.length ? `\n\n${reasons.join('\n')}` : ''}`);
  };

  if (route === '/admin') {
    return (
      <Suspense fallback={<div className="min-h-screen bg-bg" />}>
        <Admin onBack={() => navigate('/')} />
      </Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-bg text-white flex flex-col font-sans">
      <Header
        hasVideo={Boolean(currentVideo)}
        showPlayer={showPlayer}
        onTogglePlayer={() => {
          if (showPlayer) videoRef.current?.pause();
          setShowPlayer(!showPlayer);
        }}
        showFooter={showFooter}
        onToggleFooter={() => setShowFooter(!showFooter)}
        onOpenAdmin={() => navigate('/admin')}
      />

      <main className="flex-1 flex flex-col md:flex-row gap-0 md:gap-8 p-0 md:p-8 md:overflow-hidden min-h-screen md:min-h-[calc(100dvh-140px)]">
        <Player
          video={currentVideo}
          playToggle={playToggle}
          visible={showPlayer}
          onShow={() => setShowPlayer(true)}
          isFavorite={currentVideo ? favorites.includes(currentVideo.id) : false}
          onToggleFavorite={toggleFavorite}
          videoRef={videoRef}
        />
        <Sidebar
          query={query}
          onQueryChange={setQuery}
          tags={tags}
          activeTab={activeTab}
          onTabChange={changeTab}
          editingVideo={editingVideo}
          onSaveVideo={saveVideo}
          onCancelEdit={cancelEdit}
          list={list}
          library={library}
          currentId={currentVideo?.id}
          isFavorite={(id) => favorites.includes(id)}
          onSelect={selectVideo}
          onToggleFavorite={toggleFavorite}
          onEdit={startEdit}
          onDelete={deleteVideo}
          onSubmitToLibrary={submitToLibrary}
        />
      </main>

      <Footer visible={showFooter} />
    </div>
  );
}
