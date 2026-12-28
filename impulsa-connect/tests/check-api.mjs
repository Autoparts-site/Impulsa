import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const files=[];
function walk(dir){for(const item of readdirSync(dir,{withFileTypes:true})){const p=join(dir,item.name);if(item.isDirectory())walk(p);else if(item.isFile()&&p.endsWith('.js'))files.push(p);}}
walk('api');walk('server/api');walk('public');
for(const file of files)execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
process.stdout.write(`Sintaxe validada em ${files.length} arquivos JavaScript.\n`);
