// Added by plugins/with-a11y-audit.js, only when LENDSHELF_A11Y_AUDIT=1 at prebuild time.
// Never part of store builds.
//
// Runs Google's Accessibility Test Framework (the engine behind the Accessibility Scanner app)
// on every screen the app settles on, and logs each new finding as one JSON line under the
// logcat tag LendShelfA11y. scripts/a11y-android.mjs turns it on (adb shell setprop
// debug.lendshelf.a11y 1), runs the Maestro flows, and turns the log into a report.
package com.lendshelf.app.a11y

import android.app.Activity
import android.app.Application
import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.graphics.Bitmap
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.PixelCopy
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.widget.TextView
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityCheckPreset
import com.google.android.apps.common.testing.accessibility.framework.AccessibilityCheckResult.AccessibilityCheckResultType
import com.google.android.apps.common.testing.accessibility.framework.Parameters
import com.google.android.apps.common.testing.accessibility.framework.uielement.AccessibilityHierarchyAndroid
import com.google.android.apps.common.testing.accessibility.framework.utils.contrast.BitmapImage
import java.lang.ref.WeakReference
import java.util.Locale
import org.json.JSONObject

/** Starts the audit with the app process, before any activity. */
class A11yAuditProvider : ContentProvider() {
  override fun onCreate(): Boolean {
    (context?.applicationContext as? Application)?.let { A11yAudit.install(it) }
    return true
  }

  override fun query(u: Uri, p: Array<String>?, s: String?, a: Array<String>?, o: String?): Cursor? = null
  override fun getType(u: Uri): String? = null
  override fun insert(u: Uri, v: ContentValues?): Uri? = null
  override fun delete(u: Uri, s: String?, a: Array<String>?): Int = 0
  override fun update(u: Uri, v: ContentValues?, s: String?, a: Array<String>?): Int = 0
}

object A11yAudit : Application.ActivityLifecycleCallbacks {
  private const val TAG = "LendShelfA11y"
  private const val SETTLE_MS = 1200L

  private val main = Handler(Looper.getMainLooper())
  private var current: WeakReference<Activity>? = null
  private var enabled = false
  private val seen = HashSet<String>()
  private val checks by lazy {
    AccessibilityCheckPreset.getAccessibilityHierarchyChecksForPreset(AccessibilityCheckPreset.LATEST)
  }
  private val runAudit = Runnable { capture() }
  private val onLayout = ViewTreeObserver.OnGlobalLayoutListener { schedule() }
  private val onScroll = ViewTreeObserver.OnScrollChangedListener { schedule() }

  fun install(app: Application) {
    app.registerActivityLifecycleCallbacks(this)
  }

  /** `adb shell setprop debug.lendshelf.a11y 1` turns it on; anything else leaves it off. */
  private fun readSwitch(): Boolean =
    try {
      val p = Runtime.getRuntime().exec(arrayOf("getprop", "debug.lendshelf.a11y"))
      p.inputStream.bufferedReader().readText().trim() == "1"
    } catch (_: Exception) {
      false
    }

  override fun onActivityResumed(activity: Activity) {
    enabled = readSwitch()
    if (!enabled) return
    current = WeakReference(activity)
    val vto = activity.window.decorView.viewTreeObserver
    vto.addOnGlobalLayoutListener(onLayout)
    vto.addOnScrollChangedListener(onScroll)
    log(JSONObject().put("event", "start").put("sdk", Build.VERSION.SDK_INT))
    schedule()
  }

  override fun onActivityPaused(activity: Activity) {
    main.removeCallbacks(runAudit)
    val vto = activity.window.decorView.viewTreeObserver
    if (vto.isAlive) {
      vto.removeOnGlobalLayoutListener(onLayout)
      vto.removeOnScrollChangedListener(onScroll)
    }
  }

  private fun schedule() {
    if (!enabled) return
    main.removeCallbacks(runAudit)
    main.postDelayed(runAudit, SETTLE_MS)
  }

  /** Screenshot first (text contrast needs real pixels), then the checks. */
  private fun capture() {
    val activity = current?.get() ?: return
    val root = activity.window.decorView.rootView
    if (root.width == 0 || root.height == 0) return
    val bitmap = Bitmap.createBitmap(root.width, root.height, Bitmap.Config.ARGB_8888)
    try {
      PixelCopy.request(activity.window, bitmap, { result ->
        audit(root, if (result == PixelCopy.SUCCESS) bitmap else null)
      }, main)
    } catch (e: Exception) {
      audit(root, null)
    }
  }

  private fun audit(root: View, screenshot: Bitmap?) {
    try {
      val hierarchy = AccessibilityHierarchyAndroid.newBuilder(root).build()
      val params = Parameters()
      if (screenshot != null) params.putScreenCapture(BitmapImage(screenshot))
      val screen = screenTitle(root)
      for (check in checks) {
        for (result in check.runCheckOnHierarchy(hierarchy, null, params)) {
          val type = result.type
          if (type != AccessibilityCheckResultType.ERROR &&
            type != AccessibilityCheckResultType.WARNING) continue
          val el = result.element
          val bounds = el?.boundsInScreen
          val key = listOf(
            check.javaClass.simpleName, result.resultId, el?.resourceName, el?.className,
            el?.contentDescription?.toString(), el?.text?.toString(),
          ).joinToString("|")
          if (!seen.add(key)) continue
          log(
            JSONObject()
              .put("event", "finding")
              .put("check", check.javaClass.simpleName)
              .put("type", type.name)
              .put("resultId", result.resultId)
              .put("message", result.getMessage(Locale.ENGLISH).toString())
              .put("screen", screen)
              .put("className", (el?.accessibilityClassName ?: el?.className)?.toString())
              .put("text", el?.text?.toString())
              .put("contentDescription", el?.contentDescription?.toString())
              .put("resourceName", el?.resourceName)
              .put("bounds", bounds?.let { "${it.left},${it.top},${it.right},${it.bottom}" })
              // Lets the report set aside what TalkBack can't reach (e.g. the screen behind an
              // open dialog), disabled controls, and text only partly on screen.
              .put("important", el?.isImportantForAccessibility ?: true)
              .put("enabled", el?.isEnabled ?: true),
          )
        }
      }
    } catch (e: Throwable) {
      log(JSONObject().put("event", "error").put("message", e.toString()))
    } finally {
      screenshot?.recycle()
    }
  }

  /** The first heading on screen, else the first text near the top: says where a finding is. */
  private fun screenTitle(root: View): String? {
    var heading: String? = null
    var topText: String? = null
    fun walk(v: View) {
      if (heading != null || !v.isShown) return
      if (v is TextView && v.text.isNotBlank()) {
        if (Build.VERSION.SDK_INT >= 28 && v.isAccessibilityHeading) heading = v.text.toString()
        val loc = IntArray(2).also { v.getLocationOnScreen(it) }
        if (topText == null && loc[1] < root.height * 0.15) topText = v.text.toString()
      }
      if (v is ViewGroup) for (i in 0 until v.childCount) walk(v.getChildAt(i))
    }
    walk(root)
    return heading ?: topText
  }

  private fun log(json: JSONObject) {
    Log.i(TAG, json.toString())
  }

  override fun onActivityCreated(a: Activity, b: Bundle?) {}
  override fun onActivityStarted(a: Activity) {}
  override fun onActivityStopped(a: Activity) {}
  override fun onActivitySaveInstanceState(a: Activity, b: Bundle) {}
  override fun onActivityDestroyed(a: Activity) {}
}
