import React, { useEffect, useState } from 'react';

export const LANG_LOGO_MAP: Record<string, { icon: string; short: string; bg: string }> = {
  python: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/python/python-original.svg', short: 'PY', bg: 'bg-sky-500/20 text-sky-400' },
  javascript: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/javascript/javascript-original.svg', short: 'JS', bg: 'bg-amber-500/20 text-amber-400' },
  typescript: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/typescript/typescript-original.svg', short: 'TS', bg: 'bg-blue-500/20 text-blue-400' },
  java: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/java/java-original.svg', short: 'JV', bg: 'bg-orange-500/20 text-orange-400' },
  c: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/c/c-original.svg', short: 'C', bg: 'bg-indigo-500/20 text-indigo-400' },
  cpp: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/cplusplus/cplusplus-original.svg', short: 'C++', bg: 'bg-blue-600/20 text-blue-400' },
  go: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/go/go-original-wordmark.svg', short: 'GO', bg: 'bg-cyan-500/20 text-cyan-400' },
  rust: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/rust/rust-original.svg', short: 'RS', bg: 'bg-orange-600/20 text-orange-400' },
  csharp: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/csharp/csharp-original.svg', short: 'C#', bg: 'bg-violet-500/20 text-violet-400' },
  php: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/php/php-original.svg', short: 'PHP', bg: 'bg-indigo-500/20 text-indigo-400' },
  ruby: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/ruby/ruby-original.svg', short: 'RB', bg: 'bg-rose-500/20 text-rose-400' },
  bash: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/bash/bash-original.svg', short: 'SH', bg: 'bg-emerald-500/20 text-emerald-400' },
  kotlin: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/kotlin/kotlin-original.svg', short: 'KT', bg: 'bg-purple-500/20 text-purple-400' },
  swift: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/swift/swift-original.svg', short: 'SW', bg: 'bg-orange-500/20 text-orange-400' },
  dart: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/dart/dart-original.svg', short: 'DT', bg: 'bg-teal-500/20 text-teal-400' },
  sql: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/sqlite/sqlite-original.svg', short: 'SQL', bg: 'bg-emerald-500/20 text-emerald-400' },
  scala: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/scala/scala-original.svg', short: 'SC', bg: 'bg-rose-500/20 text-rose-400' },
  perl: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/perl/perl-original.svg', short: 'PL', bg: 'bg-indigo-500/20 text-indigo-400' },
  lua: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/lua/lua-original.svg', short: 'LUA', bg: 'bg-blue-500/20 text-blue-400' },
  r: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/r/r-original.svg', short: 'R', bg: 'bg-sky-500/20 text-sky-400' },
  haskell: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/haskell/haskell-original.svg', short: 'HS', bg: 'bg-purple-500/20 text-purple-400' },
  elixir: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/elixir/elixir-original.svg', short: 'EX', bg: 'bg-violet-500/20 text-violet-400' },
  clojure: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/clojure/clojure-original.svg', short: 'CLJ', bg: 'bg-emerald-500/20 text-emerald-400' },
  groovy: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/groovy/groovy-original.svg', short: 'GV', bg: 'bg-cyan-500/20 text-cyan-400' },
  ocaml: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/ocaml/ocaml-original.svg', short: 'ML', bg: 'bg-amber-500/20 text-amber-400' },
  pascal: { icon: '', short: 'PAS', bg: 'bg-slate-500/25 text-slate-300' },
  fortran: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/fortran/fortran-original.svg', short: 'F90', bg: 'bg-indigo-500/20 text-indigo-400' },
  assembly: { icon: '', short: 'ASM', bg: 'bg-zinc-500/25 text-zinc-300' },
  html: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/html5/html5-original.svg', short: 'HTML', bg: 'bg-orange-500/20 text-orange-400' },
  css: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/css3/css3-original.svg', short: 'CSS', bg: 'bg-sky-500/20 text-sky-400' },
  react: { icon: 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons/react/react-original.svg', short: 'JSX', bg: 'bg-cyan-500/20 text-cyan-400' },
};

export const LanguageLogo: React.FC<{ langKey: string; size?: 'sm' | 'md' }> = ({ langKey, size = 'sm' }) => {
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setImgErr(false);
  }, [langKey]);

  const meta = LANG_LOGO_MAP[langKey] || {
    icon: '',
    short: langKey.slice(0, 3).toUpperCase(),
    bg: 'bg-sky-500/20 text-sky-400',
  };
  const dim = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  if (meta.icon && !imgErr) {
    return (
      <img
        src={meta.icon}
        alt={langKey}
        onError={() => setImgErr(true)}
        className={`${dim} object-contain shrink-0`}
      />
    );
  }
  return (
    <span className={`${dim} rounded text-[8px] font-black inline-flex items-center justify-center shrink-0 ${meta.bg}`}>
      {meta.short}
    </span>
  );
};
