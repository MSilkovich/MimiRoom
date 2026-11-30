import fs from 'node:fs';
// Единый для всего монорепозитория файл настроек: frontend/.env.
// Секреты и локальные адреса в Git не попадают (.env в .gitignore).
export function loadEnvironment(file=new URL('../.env',import.meta.url)){
 try{for(const line of fs.readFileSync(file,'utf8').split(/\r?\n/)){const m=/^([A-Z_][A-Z0-9_]*)=(.*)$/.exec(line.trim());if(m&&!process.env[m[1]])process.env[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2')}}catch(e){if(e.code!=='ENOENT')throw e}
}
