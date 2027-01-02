import {useEffect,useRef} from 'react';
import {useTranslation} from 'react-i18next';
import * as echarts from 'echarts/core';
import {BarChart} from 'echarts/charts';
import {GridComponent,AriaComponent} from 'echarts/components';
import {CanvasRenderer} from 'echarts/renderers';
import drill from '../../portfolio/evidence/native-drill.json';
echarts.use([BarChart,GridComponent,AriaComponent,CanvasRenderer]);
export default function Evidence(){const {t,i18n}=useTranslation();const element=useRef<HTMLDivElement>(null);useEffect(()=>{if(!element.current)return;const chart=echarts.init(element.current);const draw=()=>{const css=getComputedStyle(document.documentElement);chart.setOption({animation:false,aria:{enabled:true},grid:{left:110,right:45,top:6,bottom:26},xAxis:{type:'value',axisLabel:{color:css.getPropertyValue('--muted'),formatter:'{value} s'},splitLine:{lineStyle:{color:css.getPropertyValue('--border')}}},yAxis:{type:'category',inverse:true,data:[t('detection'),t('ack'),t('restoration')],axisLabel:{color:css.getPropertyValue('--text')}},series:[{type:'bar',barWidth:17,data:[drill.mttd_seconds,drill.mtta_seconds,drill.mttr_seconds],itemStyle:{color:css.getPropertyValue('--accent'),borderRadius:[0,4,4,0]},label:{show:true,position:'right',color:css.getPropertyValue('--text'),formatter:(p:any)=>Number(p.value).toLocaleString(i18n.language,{maximumFractionDigits:2})+' s'}}]})};draw();const resize=new ResizeObserver(()=>chart.resize());resize.observe(element.current);const theme=new MutationObserver(draw);theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});return()=>{resize.disconnect();theme.disconnect();chart.dispose()}},[t,i18n.language]);return <div className="v2-chart" ref={element} role="img" aria-label={t('measured')}/>}
