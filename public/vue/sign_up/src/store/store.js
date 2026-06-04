import { defineStore } from 'pinia'

export const useAppStore = defineStore('appStore', {
    state: () => ({ 
        audioContext : null,
        clock : {
            isPlaying : false,
            bpm : 140,
            currentSongTime : 0,
            loopEnabled : true,
            loopStart : 0,
            loopEnd : 16
        },
        ui : {
            focusedTab : null,
            currentElement : false
        },
        instruments : [],
        automations : [],
        blocks: [],
        step : 1
    }),
    actions : {
        next() {
            this.step ++;
        } ,
        prev() {
            this.step --;
        }
    }
  })