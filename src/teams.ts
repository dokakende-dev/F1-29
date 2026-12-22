export interface Team{id:string;name:string;primary:number;secondary:number;num:number;numColor:number}
// 2026-os mezőny; színek/rajtszámok jellemző értékek, könnyen átírhatók.
export const TEAMS:Team[]=[
{id:'rbr',name:'Red Bull Racing',primary:0x1b2a5e,secondary:0xdb0a40,num:3,numColor:0xffd400},
{id:'fer',name:'Ferrari',primary:0xdc0000,secondary:0xfff200,num:16,numColor:0xffffff},
{id:'mer',name:'Mercedes',primary:0x00d2be,secondary:0x1a1a1a,num:63,numColor:0x111111},
{id:'mcl',name:'McLaren',primary:0xff8000,secondary:0x47c7fc,num:4,numColor:0x111111},
{id:'ast',name:'Aston Martin',primary:0x006f62,secondary:0xcedc00,num:14,numColor:0xffffff},
{id:'alp',name:'Alpine',primary:0x0090ff,secondary:0xff87bc,num:10,numColor:0xffffff},
{id:'wil',name:'Williams',primary:0x005aff,secondary:0x00a0de,num:23,numColor:0xffffff},
{id:'rb',name:'Racing Bulls',primary:0x6692ff,secondary:0xffffff,num:6,numColor:0x111111},
{id:'haa',name:'Haas',primary:0xe8e8e8,secondary:0xe10600,num:87,numColor:0x111111},
{id:'aud',name:'Audi',primary:0xc8c8c8,secondary:0xf50537,num:27,numColor:0x111111},
{id:'cad',name:'Cadillac',primary:0x15151a,secondary:0xb8b8c0,num:11,numColor:0xffffff}];
