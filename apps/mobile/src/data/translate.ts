import { requireOptionalNativeModule } from 'expo';
import { createTranslators, type Native } from './translators';

/** The phone's translator, drawn from modules/recipe-translator. Android only: null on iPhones, in the preview and in a build from before it. */
export function translators(): ReturnType<typeof createTranslators> | null {
  const native = requireOptionalNativeModule<Native>('RecipeTranslator');
  return native && createTranslators(native);
}
