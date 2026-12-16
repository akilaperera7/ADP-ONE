'use client';

import RecordedWeight from './recorded-weight';
import './body-weight.css';

export default function BodyWeightView({trainingOrigin=false}:{trainingOrigin?:boolean}={}) {
  return <RecordedWeight fromTraining={trainingOrigin}/>;
}
