import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export default function Layout() {
  const { user, login, logout } = useAuth();

  return (
    <div className="min-h-screen bg-dark-bg flex flex-col">
      <header className="border-b border-dark-border bg-dark-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 no-underline">
            <span className="text-2xl">&#9876;&#65039;</span>
            <h1 className="pixel-font text-accent-green text-sm md:text-base m-0">
              GitHub Battle
            </h1>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/wrapped"
              className="pixel-font text-[10px] no-underline px-3 py-2 rounded-full text-white transition-transform hover:scale-105"
              style={{ background: 'linear-gradient(90deg, #39d353, #58a6ff, #bc8cff)' }}
              title="Your Git Wrapped"
            >
              &#127873;<span className="hidden md:inline"> Wrapped</span>
            </Link>
            <Link
              to="/leaderboard"
              className="pixel-font text-[10px] text-dark-muted hover:text-accent-yellow transition-colors no-underline hidden md:inline"
            >
              &#127942; Leaderboard
            </Link>
            <Link
              to="/leaderboard"
              className="pixel-font text-[10px] text-dark-muted hover:text-accent-yellow transition-colors no-underline md:hidden"
              title="Leaderboard"
            >
              &#127942;
            </Link>
            <Link
              to="/create"
              className="pixel-font text-[10px] bg-accent-green/20 text-accent-green border border-accent-green/50 px-4 py-2 rounded hover:bg-accent-green/30 transition-colors no-underline text-center"
            >
              + New
            </Link>

            {/* Auth */}
            {user ? (
              <div className="flex items-center gap-2">
                <a href={`https://github.com/${user.username}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 no-underline hover:opacity-80 transition-opacity">
                  <img src={user.avatarUrl} alt={user.username} className="w-7 h-7 rounded-full" />
                  <span className="text-xs text-dark-text hidden md:inline">{user.username}</span>
                </a>
                <button
                  onClick={logout}
                  className="text-[10px] text-dark-muted hover:text-accent-red transition-colors cursor-pointer"
                  title="Sign out"
                >
                  &#10005;
                </button>
              </div>
            ) : (
              <button
                onClick={login}
                className="pixel-font text-[10px] bg-dark-bg text-dark-muted border border-dark-border px-3 py-2 rounded hover:bg-dark-border/50 hover:text-dark-text transition-colors cursor-pointer flex items-center gap-2"
              >
                <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6 w-full flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-dark-border bg-dark-card/50 mt-12">
        <div className="max-w-6xl mx-auto px-4 py-8 text-center">
          <p className="pixel-font text-[10px] text-dark-muted mb-4">
            Open source &mdash; built with React, TypeScript &amp; Netlify
          </p>
          <div className="flex items-center justify-center gap-3">
            <a
              href="https://github.com/Empreiteiro/github-battle"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 pixel-font text-[10px] bg-accent-green/20 text-accent-green border border-accent-green/50 px-4 py-2 rounded hover:bg-accent-green/30 transition-colors no-underline"
            >
              <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z"/></svg>
              Star on GitHub
            </a>
            <a
              href="https://github.com/Empreiteiro/github-battle/fork"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 pixel-font text-[10px] bg-accent-blue/20 text-accent-blue border border-accent-blue/50 px-4 py-2 rounded hover:bg-accent-blue/30 transition-colors no-underline"
            >
              <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M5 3.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm0 2.122a2.25 2.25 0 10-1.5 0v.878A2.25 2.25 0 005.75 8.5h1.5v2.128a2.251 2.251 0 101.5 0V8.5h1.5a2.25 2.25 0 002.25-2.25v-.878a2.25 2.25 0 10-1.5 0v.878a.75.75 0 01-.75.75h-4.5A.75.75 0 015 6.25v-.878zm3.75 7.378a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm3-8.75a.75.75 0 100-1.5.75.75 0 000 1.5z"/></svg>
              Fork &amp; Contribute
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
