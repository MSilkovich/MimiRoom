import {test} from 'node:test';import assert from 'node:assert/strict';
const m=new Map();globalThis.localStorage={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};globalThis.sessionStorage=globalThis.localStorage;
const {api,config}=await import('../dist/api.js');
test('guest mode serves only the public catalog and blocks every write',async()=>{
 const services=await api.list('services');assert.ok(services.length>0);assert.ok(services.every(s=>s.service_id));
 assert.equal((await api.list('book')).length,0);
 assert.equal((await api.list('users')).length,0);
 assert.equal((await api.list('pets')).length,0);
 await assert.rejects(api.save('book',{pet_id:1}),/Войдите/);
 await assert.rejects(api.remove('book',1),/Войдите/);
 await assert.rejects(api.availableSlots({service_id:1,date_from:'2026-12-01'}),/Войдите/);
 await assert.rejects(api.telegramCode(),/Войдите|входа/);
 const copy=await api.list('services');copy[0].title='mutation';assert.notEqual((await api.list('services'))[0].title,'mutation');
});
test('live list loads subsequent pages and authenticates requests',async()=>{config.mode='live';config.base='https://api.example.ru';config.token='test';const urls=[];globalThis.fetch=async(url,opts)=>{urls.push(url);assert.equal(opts.headers.Authorization,'Bearer test');return new Response(JSON.stringify(url.endsWith('offset=0')?Array.from({length:100},(_,i)=>({booking_id:i+1})):[{booking_id:101}]),{status:200})};assert.equal((await api.list('book')).length,101);assert.ok(urls[1].endsWith('offset=100'))});
test('server ignoring offset produces an explicit error instead of duplicate data',async()=>{config.mode='live';globalThis.fetch=async()=>new Response(JSON.stringify(Array.from({length:100},(_,i)=>({booking_id:i+1}))),{status:200});await assert.rejects(api.list('book'),/повторные записи/)});
