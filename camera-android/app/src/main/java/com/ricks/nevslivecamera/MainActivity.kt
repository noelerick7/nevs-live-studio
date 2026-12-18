package com.ricks.nevslivecamera

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlertDialog
import android.app.DownloadManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.net.http.SslError
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.CookieManager
import android.webkit.DownloadListener
import android.webkit.PermissionRequest
import android.webkit.SslErrorHandler
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import org.json.JSONArray
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import kotlin.concurrent.thread

/**
 * NEVS LIVE CAMERA — app telefòn nan pou NEVS LIVE STUDIO.
 *
 * Li chaje paj kamera ofisyèl la (camera.html) nan yon WebView natif,
 * li bay pèmisyon kamera/mikwo bay paj la (WebRTC), li kenbe ekran an
 * limen pandan live la, epi li gen bouton Paramèt/Mizajou.
 */
class MainActivity : ComponentActivity() {

    private var webView: WebView? = null
    private var progress: ProgressBar? = null
    private var fileChooserCallback: ValueCallback<Array<Uri>>? = null
    private var pendingPermissionRequest: PermissionRequest? = null
    private var updateDownloadId: Long = -1L
    private var updateApkFile: File? = null

    private val downloadReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val id = intent?.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L) ?: -1L
            if (id == updateDownloadId && id != -1L) {
                installUpdate()
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        try {
            startApp()
        } catch (e: Exception) {
            // Pa janm kite app la fèmen san mesaj: montre erè a ak opsyon sekou.
            showStartupError(e)
        }
    }

    private fun startApp() {
        // Ekran an rete limen pandan kamera a ap filme.
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#05070D"))
        }

        val wv = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            setBackgroundColor(Color.parseColor("#05070D"))
        }
        webView = wv

        val bar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, dp(4), Gravity.TOP
            )
            max = 100
            visibility = View.GONE
        }
        progress = bar

        val settingsButton = Button(this).apply {
            text = "⚙"
            textSize = 18f
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.argb(160, 10, 14, 24))
            layoutParams = FrameLayout.LayoutParams(dp(48), dp(48), Gravity.TOP or Gravity.END).apply {
                topMargin = dp(10)
                marginEnd = dp(10)
            }
            setOnClickListener { showSettings() }
        }

        root.addView(wv)
        root.addView(bar)
        root.addView(settingsButton)
        setContentView(root)

        // Fullscreen apre kontni an fin mete, pa anvan (evite crash demaraj).
        root.post { enterFullscreen() }

        configureWebView(wv)

        try {
            val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
            if (Build.VERSION.SDK_INT >= 33) {
                registerReceiver(downloadReceiver, filter, Context.RECEIVER_EXPORTED)
            } else {
                @Suppress("UnspecifiedRegisterReceiverFlag")
                registerReceiver(downloadReceiver, filter)
            }
        } catch (_: Exception) {
            // Mizajou a ka toujou telechaje san receiver a.
        }

        // Chaje paj la anvan; mande pèmisyon kamera/mikwo apre yon ti delè
        // pou dyalòg pèmisyon an pa bloke/kraze premye afichaj la.
        wv.loadUrl(CAMERA_URL)
        root.postDelayed({
            if (!isFinishing && !isDestroyed) requestCameraPermissions()
        }, 1200)
    }

    private fun showStartupError(e: Exception) {
        try {
            val root = FrameLayout(this).apply {
                setBackgroundColor(Color.parseColor("#05070D"))
            }
            val message = android.widget.TextView(this).apply {
                text = "NEVS LIVE CAMERA pa ka louvri sou telefòn sa a.\n\n" +
                    "Verifye Android System WebView / Chrome ajou nan Play Store, " +
                    "epi reeseye. Oswa louvri paj kamera a nan navigatè a.\n\n" +
                    "Detay: " + (e.message ?: e.javaClass.simpleName)
                setTextColor(Color.WHITE)
                textSize = 16f
                setPadding(dp(24), dp(24), dp(24), dp(24))
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.CENTER
                )
            }
            val openBrowser = Button(this).apply {
                text = "Louvri paj kamera a nan navigatè a"
                layoutParams = FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.WRAP_CONTENT,
                    FrameLayout.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
                ).apply { bottomMargin = dp(48) }
                setOnClickListener {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(CAMERA_URL)))
                    } catch (_: Exception) {
                    }
                }
            }
            root.addView(message)
            root.addView(openBrowser)
            setContentView(root)
        } catch (_: Exception) {
            Toast.makeText(this, "NEVS LIVE CAMERA pa ka louvri.", Toast.LENGTH_LONG).show()
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView(wv: WebView) {
        with(wv.settings) {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = true
            allowContentAccess = true
            loadsImagesAutomatically = true
            useWideViewPort = true
            loadWithOverviewMode = true
            builtInZoomControls = true
            displayZoomControls = false
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString NEVSLiveCamera/$APP_VERSION"
        }
        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true)

        wv.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                // Paj estidyo/kamera yo rete anndan app la; lòt lyen yo
                // louvri nan navigatè telefòn nan.
                return if (url.startsWith(STUDIO_ORIGIN)) {
                    false
                } else {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                    } catch (_: Exception) {
                    }
                    true
                }
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    showOfflineDialog()
                }
            }

            override fun onReceivedSslError(
                view: WebView?,
                handler: SslErrorHandler?,
                error: SslError?
            ) {
                handler?.cancel()
                Toast.makeText(
                    this@MainActivity,
                    "Pwoblèm sekirite koneksyon an (SSL). Verifye entènèt la epi reeseye.",
                    Toast.LENGTH_LONG
                ).show()
            }
            override fun onRenderProcessGone(
                view: WebView?,
                detail: android.webkit.RenderProcessGoneDetail?
            ): Boolean {
                // Si motè WebView la kraze, pa kite app la fèmen: rechaje paj la.
                if (isFinishing || isDestroyed) return true
                Toast.makeText(
                    this@MainActivity,
                    "Paj kamera a ap rechaje…",
                    Toast.LENGTH_SHORT
                ).show()
                try {
                    view?.loadUrl(CAMERA_URL)
                } catch (_: Exception) {
                }
                return true
            }
        }

        wv.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progress?.progress = newProgress
                progress?.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
            }

            override fun onPermissionRequest(request: PermissionRequest?) {
                if (request == null) return
                val origin = request.origin?.toString() ?: ""
                if (!origin.startsWith(STUDIO_ORIGIN)) {
                    request.deny()
                    return
                }
                val wanted = request.resources.filter {
                    it == PermissionRequest.RESOURCE_VIDEO_CAPTURE ||
                        it == PermissionRequest.RESOURCE_AUDIO_CAPTURE
                }.toTypedArray()
                if (wanted.isEmpty()) {
                    request.deny()
                    return
                }
                if (hasCameraPermissions()) {
                    request.grant(wanted)
                } else {
                    pendingPermissionRequest = request
                    requestCameraPermissions()
                }
            }

            override fun onPermissionRequestCanceled(request: PermissionRequest?) {
                if (pendingPermissionRequest == request) pendingPermissionRequest = null
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileChooserCallback?.onReceiveValue(null)
                fileChooserCallback = filePathCallback
                val intent = fileChooserParams?.createIntent()
                    ?: Intent(Intent.ACTION_GET_CONTENT).apply { type = "*/*" }
                return try {
                    @Suppress("DEPRECATION")
                    startActivityForResult(intent, REQUEST_FILE_CHOOSER)
                    true
                } catch (_: Exception) {
                    fileChooserCallback = null
                    false
                }
            }
        }

        wv.setDownloadListener(DownloadListener { url, _, _, _, _ ->
            try {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            } catch (_: Exception) {
                Toast.makeText(this, "Pa ka louvri telechajman an.", Toast.LENGTH_SHORT).show()
            }
        })
    }

    private fun hasCameraPermissions(): Boolean {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.CAMERA) ==
            PackageManager.PERMISSION_GRANTED &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
    }

    private fun requestCameraPermissions() {
        val missing = arrayOf(Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO)
            .filter {
                ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED
            }
            .toTypedArray()
        if (missing.isNotEmpty()) {
            ActivityCompat.requestPermissions(this, missing, REQUEST_PERMISSIONS)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQUEST_PERMISSIONS) {
            val pending = pendingPermissionRequest
            pendingPermissionRequest = null
            if (pending != null) {
                if (hasCameraPermissions()) {
                    val wanted = pending.resources.filter {
                        it == PermissionRequest.RESOURCE_VIDEO_CAPTURE ||
                            it == PermissionRequest.RESOURCE_AUDIO_CAPTURE
                    }.toTypedArray()
                    pending.grant(wanted)
                } else {
                    pending.deny()
                    Toast.makeText(
                        this,
                        "NEVS LIVE CAMERA bezwen pèmisyon kamera ak mikwo pou l filme.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQUEST_FILE_CHOOSER) {
            val callback = fileChooserCallback
            fileChooserCallback = null
            if (callback == null) return
            val uris: Array<Uri>? = when {
                resultCode != RESULT_OK -> null
                data?.clipData != null -> {
                    val clip = data.clipData!!
                    Array(clip.itemCount) { clip.getItemAt(it).uri }
                }
                data?.data != null -> arrayOf(data.data!!)
                else -> null
            }
            callback.onReceiveValue(uris)
        }
    }

    private fun showSettings() {
        val items = arrayOf(
            "🔄 Verifye mizajou",
            "↻ Rechaje paj kamera a",
            "🌐 Louvri estidyo a nan navigatè a"
        )
        AlertDialog.Builder(this)
            .setTitle("⚙ NEVS LIVE CAMERA v$APP_VERSION")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> checkForUpdate()
                    1 -> webView?.reload()
                    2 -> try {
                        startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(STUDIO_ORIGIN)))
                    } catch (_: Exception) {
                    }
                }
            }
            .setNegativeButton("Fèmen", null)
            .show()
    }

    private fun showOfflineDialog() {
        if (isFinishing || isDestroyed) return
        AlertDialog.Builder(this)
            .setTitle("📡 Pa gen koneksyon")
            .setMessage(
                "NEVS LIVE CAMERA pa ka rive nan estidyo a. Verifye Wi-Fi oswa " +
                    "done mobil la, epi reeseye. Si sèvè a t ap dòmi, premye " +
                    "chajman an ka pran yon ti tan."
            )
            .setPositiveButton("Reeseye") { _, _ -> webView?.loadUrl(CAMERA_URL) }
            .setNegativeButton("Fèmen", null)
            .show()
    }

    /** Verifye GitHub releases yo pou yon nouvo vèsyon camera-v*. */
    private fun checkForUpdate() {
        Toast.makeText(this, "Ap verifye mizajou…", Toast.LENGTH_SHORT).show()
        thread {
            var newestVersion: String? = null
            var apkUrl: String? = null
            try {
                val conn = URL(RELEASES_API).openConnection() as HttpURLConnection
                conn.setRequestProperty("Accept", "application/vnd.github+json")
                conn.setRequestProperty("User-Agent", "NEVSLiveCamera/$APP_VERSION")
                conn.connectTimeout = 10000
                conn.readTimeout = 10000
                if (conn.responseCode == 200) {
                    val releases = JSONArray(conn.inputStream.bufferedReader().readText())
                    for (i in 0 until releases.length()) {
                        val release = releases.getJSONObject(i)
                        val tag = release.optString("tag_name")
                        if (!tag.startsWith("camera-v")) continue
                        val version = tag.removePrefix("camera-v")
                        if (!isNewer(version, APP_VERSION)) continue
                        val assets = release.optJSONArray("assets") ?: continue
                        for (j in 0 until assets.length()) {
                            val asset = assets.getJSONObject(j)
                            if (asset.optString("name") == APK_ASSET) {
                                if (newestVersion == null || isNewer(version, newestVersion!!)) {
                                    newestVersion = version
                                    apkUrl = asset.optString("browser_download_url")
                                }
                            }
                        }
                    }
                }
                conn.disconnect()
            } catch (_: Exception) {
                // San entènèt: mesaj anba a ap esplike l.
            }
            runOnUiThread {
                if (isFinishing || isDestroyed) return@runOnUiThread
                val version = newestVersion
                val url = apkUrl
                if (version != null && !url.isNullOrEmpty()) {
                    AlertDialog.Builder(this)
                        .setTitle("🔄 Nouvo vèsyon disponib")
                        .setMessage(
                            "NEVS LIVE CAMERA v$version disponib (ou sou v$APP_VERSION). " +
                                "Telechaje epi enstale l sou ansyen an?"
                        )
                        .setPositiveButton("Telechaje") { _, _ -> downloadUpdate(url) }
                        .setNegativeButton("Pita", null)
                        .show()
                } else {
                    Toast.makeText(
                        this,
                        "Ou sou dènye vèsyon an (v$APP_VERSION), oswa pa gen entènèt pou verifye.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }
    }

    private fun isNewer(candidate: String, current: String): Boolean {
        val a = candidate.split(".").map { it.filter { c -> c.isDigit() }.toIntOrNull() ?: 0 }
        val b = current.split(".").map { it.filter { c -> c.isDigit() }.toIntOrNull() ?: 0 }
        for (i in 0 until maxOf(a.size, b.size)) {
            val x = a.getOrElse(i) { 0 }
            val y = b.getOrElse(i) { 0 }
            if (x != y) return x > y
        }
        return false
    }

    private fun downloadUpdate(url: String) {
        try {
            val dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
            if (dir != null && !dir.exists()) dir.mkdirs()
            val file = File(dir, APK_ASSET)
            if (file.exists()) file.delete()
            updateApkFile = file
            val request = DownloadManager.Request(Uri.parse(url))
                .setTitle("NEVS LIVE CAMERA — mizajou")
                .setDescription("Ap telechaje nouvo vèsyon an…")
                .setNotificationVisibility(
                    DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED
                )
                .setDestinationUri(Uri.fromFile(file))
                .setMimeType("application/vnd.android.package-archive")
            val manager = getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            updateDownloadId = manager.enqueue(request)
            Toast.makeText(this, "Telechajman mizajou a kòmanse…", Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            Toast.makeText(this, "Telechajman an pa ka kòmanse.", Toast.LENGTH_LONG).show()
        }
    }

    private fun installUpdate() {
        val file = updateApkFile ?: return
        if (!file.exists()) return
        try {
            val uri = FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        } catch (_: Exception) {
            Toast.makeText(
                this,
                "Mizajou a telechaje, men enstalasyon an pa ka louvri otomatikman.",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun enterFullscreen() {
        if (Build.VERSION.SDK_INT >= 30) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let { controller ->
                controller.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                controller.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                View.SYSTEM_UI_FLAG_FULLSCREEN or
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                    View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION or
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                )
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterFullscreen()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        val wv = webView
        if (wv != null && wv.canGoBack()) {
            wv.goBack()
        } else {
            AlertDialog.Builder(this)
                .setTitle("NEVS LIVE CAMERA")
                .setMessage("Fèmen app kamera a? Si w te nan yon live, kamera w la ap dekonekte.")
                .setPositiveButton("Wi, fèmen") { _, _ -> finish() }
                .setNegativeButton("Non, rete", null)
                .show()
        }
    }

    override fun onPause() {
        super.onPause()
        webView?.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView?.onResume()
        enterFullscreen()
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(downloadReceiver)
        } catch (_: Exception) {
        }
        try {
            webView?.stopLoading()
            webView?.destroy()
        } catch (_: Exception) {
        }
        webView = null
        super.onDestroy()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    companion object {
        private const val APP_VERSION = "1.0.1"
        private const val STUDIO_ORIGIN = "https://nevs-live-studio.onrender.com"
        private const val CAMERA_URL = "$STUDIO_ORIGIN/camera.html"
        private const val RELEASES_API =
            "https://api.github.com/repos/noelerick7/nevs-live-studio/releases?per_page=30"
        private const val APK_ASSET = "NevLiveCamera.apk"
        private const val REQUEST_PERMISSIONS = 1001
        private const val REQUEST_FILE_CHOOSER = 1002
    }
}
