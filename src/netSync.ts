export interface NetState{id:string;x:number;z:number;h:number;v:number}
export interface NetSync{
 join(room:string,teamId:string):void;
 leave():void;
 sendState(s:Omit<NetState,'id'>):void;
 onState(cb:(s:NetState)=>void):void;
 onLeave(cb:(id:string)=>void):void;}
/** Egyjátékos mód: nem csinál semmit. Később: WebSocketNet implements NetSync. */
export class NullNet implements NetSync{
 join(){}leave(){}sendState(){}onState(){}onLeave(){}}
