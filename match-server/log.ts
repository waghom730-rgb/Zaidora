// One line of JSON per event, on standard output. No names, addresses, codes or tokens ever go in it.

export interface Log {
  debug(what: string, more?: object): void;
  info(what: string, more?: object): void;
  warn(what: string, more?: object): void;
}

const LEVELS = ['debug', 'info', 'warn', 'silent'] as const;

export function makeLog(level: (typeof LEVELS)[number], write: (line: string) => void = (l) => console.log(l)): Log {
  const at = LEVELS.indexOf(level);
  const put = (l: 'debug' | 'info' | 'warn') => (what: string, more: object = {}): void => {
    if (LEVELS.indexOf(l) >= at) write(JSON.stringify({ time: new Date().toISOString(), level: l, what, ...more }));
  };
  return { debug: put('debug'), info: put('info'), warn: put('warn') };
}
