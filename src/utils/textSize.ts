import { fyo } from 'src/initFyo';
import { ref } from 'vue';
import {
  DEFAULT_TEXT_SIZE,
  getTextSizeFactor,
  isTextSizeKey,
  TextSizeKey,
} from 'utils/textSize';

function readSaved(): TextSizeKey {
  const value = fyo.config.get('textSize');
  return isTextSizeKey(value) ? value : DEFAULT_TEXT_SIZE;
}

/** The text size in use now; shared by the sidebar switch and Settings. */
export const textSizeRef = ref<TextSizeKey>(readSaved());

export function getTextSizeLabels(): Record<TextSizeKey, string> {
  return {
    normal: fyo.t`Normal`,
    big: fyo.t`Big`,
    bigger: fyo.t`Bigger`,
    veryBig: fyo.t`Very Big`,
  };
}

/** Change the text size of the whole app at once and remember it. */
export function setTextSize(key: TextSizeKey) {
  textSizeRef.value = key;
  fyo.config.set('textSize', key);
  ipc.setZoomFactor(getTextSizeFactor(key));
  // Lists and tables measure their space on resize; let them re-measure.
  window.dispatchEvent(new Event('resize'));
}
