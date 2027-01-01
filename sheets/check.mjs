import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { amount, csv, readTotal } from '../docs/model.js';

test('IDR and receipt validation',()=>{
  assert.equal(amount('12.500'),12500);
  assert.equal(amount('1,5'),0);
  assert.equal(readTotal('SUBTOTAL 60.000\nTOTAL Rp 50.000,00\nTunai 100.000'),50000);
  assert.equal(readTotal('Subtotal 25.000\nKembali 15.000'),0);
});
function service(initial=[]){
 const props=new Map([['key','secret']]);
 let grid=initial;
 const sheet={
 getLastRow:()=>grid.length,getLastColumn:()=>grid[0]?.length,
 getMaxRows:()=>1000,setFrozenRows(){},setColumnWidth(){},
 getRange:()=>({
   setValues(values){grid=values},getValues:()=>[grid[0]],
   setFontWeight(){return this},setBackground(){return this},setFontColor(){},setNumberFormat(){}
 })
 };
 const ctx=vm.createContext({
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v)})},
  LockService:{getScriptLock:()=>({waitLock(){},hasLock:()=>true,releaseLock(){}})},
  SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}},
  ContentService:{createTextOutput:str=>({setMimeType:()=>JSON.parse(str).status}),MimeType:{JSON:'json'}}
 });
 vm.runInContext(readFileSync(new URL('./Duwit.gs',import.meta.url),'utf8'),ctx);
 return {post:body=>ctx.doPost({postData:{contents:JSON.stringify(body)}}),grid:()=>grid};
}
test('Google Apps Script mirror, wrong key, foreign data, edits, replay, deletion and formula safety',()=>{
 const s=service();
 const item={date:'2026-08-15',value:-35000,title:'=1+1',member:'Saya',category:'Belanja',id:crypto.randomUUID()};
 const data={book:crypto.randomUUID(),revision:1,rows:[item],key:'secret'};
 assert.equal(service([['data lain']]).post(data),'occupied');
 assert.equal(s.post({...data,key:'x'}),'key');
 assert.equal(s.grid().length,0);
 assert.equal(s.post(data),'ok');
 assert.equal(s.post(data),'ok');
 assert.equal(s.grid().length,2);
 assert.equal(s.grid()[1][1],"'=1+1");
 assert.match(csv([item]),/'=1\+1/);
 assert.equal(s.grid()[1][4],35000);
 assert.equal(s.post({...data,book:crypto.randomUUID()}),'device');
 assert.equal(s.post({...data,revision:2,rows:[{...item,value:4000}]}),'ok');
 assert.equal(s.grid()[1][3],4000);
 assert.equal(s.post(data),'older');
 assert.equal(s.post({...data,revision:3,rows:[]}),'ok');
 assert.equal(s.grid()[1].join(''),'');
});
