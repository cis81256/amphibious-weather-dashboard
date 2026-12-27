/** 欄位一律使用當地日曆日期與台灣 24 小時制。null 表示缺值。 */
export interface ForecastDay {
  date: string;
  condition?: string;
  low?: number | null;
  high?: number | null;
  rain?: number | null;
}
export interface Coast {
  location: string;
  sunrise?: string | null;
  highTides?: string[];
}
export interface WeatherCard extends ForecastDay {
  location: string;
  title?: string;
  signature?: string;
  feelsLow?: number | null;
  feelsHigh?: number | null;
  humidity?: number | null;
  windDirection?: string;
  windLevel?: number | null;
  windSpeed?: number | null;
  heat?: {index?:number | null; label?:string; tone?:''|'safe'|'caution'|'danger'} | null;
  coast?: Coast | null;
  region?: string;
  forecast?: ForecastDay[];
  notes?: string[];
  takeaway?: string;
  source?: string;
  updatedAt?: string;
  maps?: Array<{src:string;label?:string;source?:string}>;
}
export interface CardOptions {
  layout?: 'brief'|'full';
  theme?: 'navy'|'paper'|'field'|'coast'|'press'|'night';
  scale?: 1|2;
  filename?: string;
}
export interface TimeWindows {
  sunrise:string; solar:string;
  tides:Array<{time:string;period:string;start:number;end:number}>;
  status:'none'|'missing'|'overlap';
  overlap:string[]; result:string;
}
export type DataSource = WeatherCard | (() => WeatherCard | Promise<WeatherCard>);
export type Rendered = {width:number;height:number;filename:string;blob:Blob};
export interface ThunderCardAPI {
  version: string;
  readonly themes: Readonly<Record<NonNullable<CardOptions['theme']>,string>>;
  tokens: Record<string,unknown>;
  ready(): Promise<HTMLImageElement>;
  render(data: WeatherCard, opts?:CardOptions):Promise<HTMLCanvasElement>;
  encode(canvas: HTMLCanvasElement):Promise<Blob>;
  toBlob(data: WeatherCard, opts?:CardOptions):Promise<Blob>;
  nameFor(data: WeatherCard, opts?:CardOptions):string;
  save(blob: Blob, name:string):void;
  download(data: WeatherCard, opts?:CardOptions):Promise<Blob>;
  bind(button: HTMLButtonElement|string, data:DataSource, opts?:CardOptions & {onError?:(e:Error)=>void}):()=>void;
  windows(coast: Partial<Coast>):TimeWindows;
  analyze(data:WeatherCard):{coast:(TimeWindows & {location:string})|null; notes:string[]; takeaway:string};
}
export function loadThunderCard():Promise<ThunderCardAPI>;
export function createThunderPreview(elements:{image:HTMLImageElement;link:HTMLAnchorElement;status:HTMLElement}):{
  update(source:DataSource,opts?:CardOptions):Promise<Rendered|null>;
  reset(message?:string):void;
  destroy():void;
};

