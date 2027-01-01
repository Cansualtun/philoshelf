import {DatabaseSync} from 'node:sqlite';
import {existsSync, mkdirSync, realpathSync} from 'node:fs';
import {isAbsolute, join} from 'node:path';

const [root, release] = process.argv.slice(2);
const directory = process.env.DATA_DIR;
if (!directory || !isAbsolute(directory) || !/^[\w-]+$/.test(release)) {
  throw Error('Kalıcı, mutlak bir DATA_DIR konumu ve geçerli sürüm adı gerekli.');
}
const file = join(directory, 'philoshelf.sqlite');
const current = join(root, 'current');
if (!existsSync(file) && existsSync(current)) {
  throw Error('Mevcut veritabanı bulunamadı. Boş veritabanına geçiş durduruldu.');
}
mkdirSync(directory, {recursive:true});
const releases = join(realpathSync(root), 'releases');
const location = realpathSync(directory);
if (location === releases || location.startsWith(releases + '/') ||
    (existsSync(file) && realpathSync(file).startsWith(releases + '/'))) {
  throw Error('DATA_DIR uygulamanın sürüm dizinleri dışında olmalı.');
}
if (existsSync(file)) {
  const db = new DatabaseSync(file, {readOnly:true});
  db.prepare('SELECT id FROM admins LIMIT 1').get();
  const backups = join(directory, 'backups');
  mkdirSync(backups, {recursive:true, mode:0o700});
  const target = join(backups, release + '.sqlite');
  db.prepare('VACUUM INTO ?').run(target);
  db.close();
  const copy = new DatabaseSync(target, {readOnly:true});
  if (copy.prepare('PRAGMA quick_check').get().quick_check !== 'ok') throw Error('Yedek doğrulanamadı.');
  copy.close();
}
