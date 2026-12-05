import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';

const directory=process.env.DATA_DIR||'./data';
mkdirSync(directory,{recursive:true});
const connection=new DatabaseSync(join(directory,'workspace.sqlite'));
connection.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
function transaction(work){
  connection.exec('BEGIN IMMEDIATE');
  try{const result=work();connection.exec('COMMIT');return result}
  catch(error){connection.exec('ROLLBACK');throw error}
}
const migrations=new URL('../migrations/',import.meta.url);
transaction(()=>{
  connection.exec('CREATE TABLE IF NOT EXISTS applied_migrations(name TEXT PRIMARY KEY)');
  const applied=connection.prepare('SELECT name FROM applied_migrations WHERE name=?');
  const record=connection.prepare('INSERT INTO applied_migrations(name) VALUES (?)');
  for(const name of readdirSync(migrations).filter(name=>name.endsWith('.sql')).sort()){
    if(applied.get(name))continue;
    connection.exec(readFileSync(new URL(name,migrations),'utf8'));
    record.run(name);
  }
});
class Statement{
  constructor(sql,params=[]){this.sql=sql;this.params=params}
  bind(...params){return new Statement(this.sql,params)}
  first(){return connection.prepare(this.sql).get(...this.params)}
  run(){return {meta:connection.prepare(this.sql).run(...this.params)}}
  all(){return {results:connection.prepare(this.sql).all(...this.params)}}
}
export const db={
  prepare(sql){return new Statement(sql)},
  batch(statements){return transaction(()=>statements.map(statement=>statement.all()))}
};
