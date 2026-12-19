import {mountTour} from './tour-player'
mountTour(document.getElementById('show'),JSON.parse(document.getElementById('data').textContent))
