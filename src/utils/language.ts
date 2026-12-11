import { DEFAULT_LANGUAGE } from 'fyo/utils/consts';
import { setLanguageMapOnTranslationString } from 'fyo/utils/translation';
import { fyo } from 'src/initFyo';
import { systemLanguageRef } from './refs';

// Language: Language Code in books/translations
export const languageCodeMap: Record<string, string> = {
  English: 'en',
  Tamil: 'ta',
};

// Name of each language written in that language, for the language switch
export const languageNativeNames: Record<string, string> = {
  English: 'English',
  Tamil: 'தமிழ்',
};

export async function setLanguageMap(
  initLanguage?: string,
  dontReload = false
) {
  const oldLanguage = fyo.config.get('language') as string;
  initLanguage ??= oldLanguage;
  const { code, language, usingDefault } = getLanguageCode(
    initLanguage,
    oldLanguage
  );

  let success = true;
  if (code === 'en') {
    /**
     * English uses a small map (translations/en.csv) that swaps technical
     * words for everyday ones, eg. "Submit" -> "Confirm". If it cannot be
     * loaded the plain source text is used.
     */
    const loaded = await fetchAndSetLanguageMap('en', true);
    if (!loaded) {
      setLanguageMapOnTranslationString(undefined);
    }
  } else {
    success = await fetchAndSetLanguageMap(code);
  }

  // Tell screen readers which language the page is in
  document.documentElement.lang = code;

  if (success && !usingDefault) {
    fyo.config.set('language', language);
    systemLanguageRef.value = language;
  }

  if (!dontReload && success && initLanguage !== oldLanguage) {
    ipc.reloadWindow();
  }
  return success;
}

function getLanguageCode(initLanguage: string, oldLanguage: string) {
  let language = initLanguage ?? oldLanguage;
  let usingDefault = false;

  if (!language) {
    language = DEFAULT_LANGUAGE;
    usingDefault = true;
  }
  const code = languageCodeMap[language] ?? 'en';
  return { code, language, usingDefault };
}

async function fetchAndSetLanguageMap(code: string, quiet = false) {
  const { success, message, languageMap } = await ipc.getLanguageMap(code);

  if (!success && quiet) {
    return false;
  }

  if (!success) {
    const { showToast } = await import('src/utils/interactive');
    showToast({ type: 'error', message });
  } else {
    setLanguageMapOnTranslationString(languageMap);
    await fyo.db.translateSchemaMap(languageMap);
  }

  return success;
}
