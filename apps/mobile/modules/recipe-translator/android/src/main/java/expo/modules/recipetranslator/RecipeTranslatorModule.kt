package expo.modules.recipetranslator

import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.nl.translate.TranslateRemoteModel
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val FAILED = "ERR_TRANSLATOR"

/**
 * Google ML Kit's translator. It works on the phone: no text leaves it. Each language is downloaded once, about 30 MB,
 * and the app asks before it calls `download`. What may be trusted in an answer is decided in packages/core/src/translate.ts.
 */
class RecipeTranslatorModule : Module() {
  /** The last pair of languages stays open, because a recipe is many sentences. */
  private var pair = ""
  private var open: Translator? = null

  override fun definition() = ModuleDefinition {
    Name("RecipeTranslator")

    // The languages on this phone: "fr", "ar".
    AsyncFunction("downloaded") { promise: Promise ->
      RemoteModelManager.getInstance().getDownloadedModels(TranslateRemoteModel::class.java)
        .addOnSuccessListener { models -> promise.resolve(models.map { it.language }) }
        .addOnFailureListener { e -> promise.reject(FAILED, e.message, e) }
    }

    // Not only over Wi-Fi: the app names the size and the person agreed to it.
    AsyncFunction("download") { from: String, to: String, promise: Promise ->
      translator(from, to).downloadModelIfNeeded(DownloadConditions.Builder().build())
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { e -> promise.reject(FAILED, e.message, e) }
    }

    AsyncFunction("translate") { text: String, from: String, to: String, promise: Promise ->
      translator(from, to).translate(text)
        .addOnSuccessListener { promise.resolve(it) }
        .addOnFailureListener { e -> promise.reject(FAILED, e.message, e) }
    }

    OnDestroy {
      close()
    }
  }

  @Synchronized
  private fun translator(from: String, to: String): Translator {
    val wanted = "$from-$to"
    open?.let { if (pair == wanted) return it }
    close()
    val made = Translation.getClient(TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build())
    open = made
    pair = wanted
    return made
  }

  @Synchronized
  private fun close() {
    open?.close()
    open = null
    pair = ""
  }
}
