package com.kuiralabs.starter.counter

import android.app.Activity
import android.os.Bundle
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Typeface
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.GradientDrawable
import android.os.SystemClock
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.widget.*
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URI
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var input: EditText
    private lateinit var runButton: Button
    private lateinit var scanButton: Button
    private lateinit var output: TextView
    private lateinit var notice: TextView
    private lateinit var manualPanel: LinearLayout
    private lateinit var manualToggle: TextView
    private lateinit var banner: LinearLayout
    private lateinit var bannerTitle: TextView
    private lateinit var bannerDetail: TextView
    private lateinit var progress: LinearLayout
    private lateinit var caseLabel: TextView
    private lateinit var logToggle: TextView

    // design/design.md 색. 시스템의 라이트/다크 설정을 따릅니다.
    private val night by lazy {
        resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK ==
            Configuration.UI_MODE_NIGHT_YES
    }
    private fun tone(dark: Long, light: Long): Int = (if (night) dark else light).toInt()
    private val canvas get() = tone(0xFF05060F, 0xFFFFFFFF)
    private val ink get() = tone(0xFFF4F5FA, 0xFF0B0D1A)
    private val inkMuted get() = tone(0xFFA6ABC2, 0xFF565B73)
    private val surface get() = tone(0xFF0E1020, 0xFFF4F5FA)
    private val hairline get() = tone(0xFF23263A, 0xFFDCDFEA)
    private val accent get() = tone(0xFF7C8CFF, 0xFF3A49C9)
    private val accentFill get() = tone(0xFF4F5FE0, 0xFF3A49C9)
    private val success get() = tone(0xFF3FB868, 0xFF1F8A45)
    private val danger get() = tone(0xFFF0616D, 0xFFC7323F)

    private enum class StageState(val mark: String, val ko: String, val en: String) {
        PENDING("○", "", ""), ACTIVE("●", "진행 중", "Running"), DONE("✓", "완료", "Done"),
        SKIPPED("–", "건너뜀", "Skipped"), FAILED("✕", "실패", "Failed"),
        CANCELLED("–", "취소됨", "Cancelled")
    }

    // 화면 문구의 한국어/영문 전환. 로그와 오류 원문은 실행기가 내는 그대로 둡니다.
    private var english = false
    private lateinit var langThumb: View
    private lateinit var langKo: TextView
    private lateinit var langEn: TextView
    private val statics = ArrayList<Triple<TextView, String, String>>()
    private var noticeText: Pair<String, String>? = null
    private var caseInfo: List<String>? = null
    private var cancelling = false
    private var finishedSeconds = ""
    private fun tr(ko: String, en: String) = if (english) en else ko
    private fun TextView.bi(ko: String, en: String) {
        statics.add(Triple(this, ko, en))
        text = tr(ko, en)
    }

    // 맨 위 버튼 하나가 상태에 따라 QR 스캔 / 취소 / 실행 중 표시를 맡습니다.
    private enum class Primary { SCAN, CANCEL, BUSY }
    private var primary = Primary.SCAN
    // 번들 받기 단계에서만 씁니다. 실행기가 시작된 뒤에는 중단하지 않습니다.
    @Volatile private var cancelRequested = false
    private var cancelled = false
    private val cancelMessage = "다운로드가 취소됐습니다."

    private class StageRow(val mark: TextView, val name: TextView, val state: TextView)

    // design/voice.md의 단계 이름.
    private val stageNames = listOf("번들 받기", "회로 실행", "폰에서 증명", "PC에서 검증")
    private val stageNamesEn = listOf("Get bundle", "Run circuit", "Prove on phone", "Verify on PC")
    private fun stageName(index: Int) = tr(stageNames[index], stageNamesEn[index])
    private val stageRows = ArrayList<StageRow>()
    private val stageStates = Array(4) { StageState.PENDING }
    private var activeStage = -1
    private var startedAt = 0L
    private var firstFailure: String? = null
    private var passSeen = false
    private var suiteResult: MatchResult? = null
    private var suiteIncomplete: String? = null

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density + 0.5f).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // 저장된 선택이 없으면 시스템 언어를 따릅니다.
        english = (getPreferences(MODE_PRIVATE).getString("lang", null)
            ?: resources.configuration.locales[0].language) != "ko"

        window.setBackgroundDrawable(ColorDrawable(canvas))
        // 밝은 배경에서는 상태바·내비게이션 바 아이콘을 어둡게.
        val lightBars = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or
            WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(24), dp(16), dp(16))
        }
        val fullWidth = {
            LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            )
        }

        // 좌우로 움직이는 언어 스위치. 손잡이가 놓인 쪽이 현재 언어입니다.
        val segment = dp(56)
        langThumb = View(this).apply {
            background = GradientDrawable().apply {
                setColor(accentFill)
                cornerRadius = dp(16).toFloat()
            }
        }
        val segmentLabel = { label: String ->
            TextView(this).apply {
                text = label
                textSize = 13f
                gravity = Gravity.CENTER
            }
        }
        langKo = segmentLabel("한국어")
        langEn = segmentLabel("EN")
        val track = FrameLayout(this).apply {
            background = GradientDrawable().apply {
                setColor(surface)
                cornerRadius = dp(18).toFloat()
                setStroke(dp(1), hairline)
            }
            setPadding(dp(2), dp(2), dp(2), dp(2))
            addView(langThumb, FrameLayout.LayoutParams(segment, dp(32)))
            addView(LinearLayout(this@MainActivity).apply {
                orientation = LinearLayout.HORIZONTAL
                addView(langKo, LinearLayout.LayoutParams(segment, dp(32)))
                addView(langEn, LinearLayout.LayoutParams(segment, dp(32)))
            })
        }
        val langToggle = FrameLayout(this).apply {
            minimumHeight = dp(48)
            addView(track, FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.WRAP_CONTENT,
                FrameLayout.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER_VERTICAL
            ))
            setOnClickListener {
                english = !english
                getPreferences(MODE_PRIVATE).edit()
                    .putString("lang", if (english) "en" else "ko").apply()
                relabel()
                langThumb.animate().translationX(if (english) segment.toFloat() else 0f)
                    .setDuration(150).start()
            }
        }
        root.addView(LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            addView(TextView(this@MainActivity).apply {
                text = "NightPort"
                textSize = 28f
                setTypeface(null, Typeface.BOLD)
                setTextColor(ink)
            }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
            addView(langToggle)
        }, fullWidth())

        root.addView(TextView(this).apply {
            bi("QR 번들 / 폰 증명 생성\nPC 독립 검증 결과 확인",
                "QR bundle / proof on the phone\nIndependent verification on the PC")
            textSize = 15f
            setTextColor(inkMuted)
            setPadding(0, dp(8), 0, dp(24))
        })

        // 주 동작은 QR 스캔 하나. 직접 입력은 아래에 접어 둡니다.
        scanButton = Button(this).apply {
            textSize = 16f
            isAllCaps = false
            minHeight = dp(48)
            stateListAnimator = null
            setOnClickListener {
                if (primary == Primary.CANCEL) {
                    cancelRequested = true
                    setPrimary(Primary.BUSY, true)
                    return@setOnClickListener
                }

                scanButton.isEnabled = false
                scanButton.alpha = 0.5f
                notice.visibility = View.GONE

                val options =
                    com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions.Builder()
                        .setBarcodeFormats(
                            com.google.mlkit.vision.barcode.common.Barcode.FORMAT_QR_CODE
                        )
                        .build()

                com.google.mlkit.vision.codescanner.GmsBarcodeScanning.getClient(
                    this@MainActivity, options
                ).startScan()
                    .addOnSuccessListener { barcode ->
                        if (!isDestroyed) {
                            val payload = barcode.rawValue
                            if (payload.isNullOrBlank()) {
                                say("QR에서 세션 정보를 읽지 못했습니다.",
                                    "Could not read session info from the QR.")
                            } else {
                                input.setText(payload)
                                startCheck()
                            }
                        }
                    }
                    .addOnCanceledListener {
                        if (!isDestroyed) say("QR 스캔을 취소했습니다.", "QR scan cancelled.")
                    }
                    .addOnFailureListener {
                        if (!isDestroyed) {
                            say("QR 스캐너 실행 실패: Google Play services 및 인터넷 연결을 확인하세요.",
                                "QR scanner failed to start: check Google Play services and your internet connection.")
                        }
                    }
                    .addOnCompleteListener {
                        // 스캔 결과로 실행이 시작됐으면 버튼은 이미 취소 상태입니다.
                        if (!isDestroyed && primary == Primary.SCAN) {
                            scanButton.isEnabled = true
                            scanButton.alpha = 1f
                        }
                    }
            }
        }
        setPrimary(Primary.SCAN)
        root.addView(scanButton, fullWidth())

        notice = TextView(this).apply {
            textSize = 13f
            setTextColor(inkMuted)
            setPadding(0, dp(8), 0, 0)
            visibility = View.GONE
        }
        root.addView(notice, fullWidth())

        val supplied = intent.getStringExtra("session") ?: ""

        manualToggle = TextView(this).apply {
            textSize = 15f
            setTextColor(accent)
            minHeight = dp(48)
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(8), 0, 0)
            setOnClickListener {
                showManual(manualPanel.visibility != View.VISIBLE)
            }
        }
        root.addView(manualToggle, fullWidth())

        manualPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
        }
        manualPanel.addView(TextView(this).apply {
            bi("QR을 쓸 수 없을 때 USB 주소나 세션 JSON을 붙여 넣습니다.",
                "Paste a USB address or session JSON when QR is unavailable.")
            textSize = 13f
            setTextColor(inkMuted)
        })

        input = EditText(this).apply {
            minLines = 3
            maxLines = 6
            setSingleLine(false)
            setTextColor(ink)
            setHintTextColor(inkMuted)
            backgroundTintList = ColorStateList.valueOf(hairline)
            setText(supplied)
        }
        manualPanel.addView(input, fullWidth().apply { topMargin = dp(8) })

        runButton = Button(this).apply {
            bi("다운로드 및 해시 검사", "Download and check hashes")
            isAllCaps = false
            textSize = 16f
            setTextColor(ink)
            minHeight = dp(48)
            stateListAnimator = null
            background = GradientDrawable().apply {
                setColor(surface)
                cornerRadius = dp(8).toFloat()
                setStroke(dp(1), hairline)
            }
            setOnClickListener { startCheck() }
        }
        manualPanel.addView(runButton, fullWidth().apply { topMargin = dp(8) })
        root.addView(manualPanel, fullWidth())
        // 인텐트로 세션을 받았으면 바로 볼 수 있게 펼쳐 둡니다.
        showManual(supplied.isNotEmpty())

        // 결과 배너: 실행이 끝나면 단계 목록 위에 나타납니다.
        bannerTitle = TextView(this).apply {
            textSize = 20f
            setTypeface(null, Typeface.BOLD)
        }
        bannerDetail = TextView(this).apply {
            textSize = 15f
            setTextColor(ink)
            setPadding(0, dp(4), 0, 0)
        }
        banner = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(16), dp(12), dp(16), dp(12))
            visibility = View.GONE
            addView(bannerTitle)
            addView(bannerDetail)
        }
        root.addView(banner, fullWidth().apply { topMargin = dp(24) })

        progress = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            visibility = View.GONE
        }
        caseLabel = TextView(this).apply {
            textSize = 13f
            setTextColor(inkMuted)
            visibility = View.GONE
        }
        progress.addView(caseLabel)
        for (name in stageNames) {
            val mark = TextView(this).apply {
                textSize = 16f
                gravity = Gravity.CENTER
            }
            val label = TextView(this).apply {
                text = name
                textSize = 16f
                setTextColor(inkMuted)
            }
            val state = TextView(this).apply {
                textSize = 13f
                setTextColor(inkMuted)
            }
            progress.addView(LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                minimumHeight = dp(40)
                addView(mark, LinearLayout.LayoutParams(dp(28), LinearLayout.LayoutParams.WRAP_CONTENT))
                addView(label, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
                addView(state)
            })
            stageRows.add(StageRow(mark, label, state))
        }
        root.addView(progress, fullWidth().apply { topMargin = dp(24) })

        logToggle = TextView(this).apply {
            textSize = 13f
            setTextColor(accent)
            minHeight = dp(48)
            gravity = Gravity.CENTER_VERTICAL
            visibility = View.GONE
            setOnClickListener { showLog(output.visibility != View.VISIBLE) }
        }
        root.addView(logToggle, fullWidth())

        output = TextView(this).apply {
            text = "새 서버 세션 주소를 입력하세요."
            textSize = 13f
            typeface = Typeface.MONOSPACE
            setTextColor(inkMuted)
            setTextIsSelectable(true)
            visibility = View.GONE
        }
        root.addView(output, fullWidth())

        setContentView(ScrollView(this).apply {
            isFillViewport = true
            addView(root)
            // 상태바·카메라 홀·내비게이션 바·키보드에 내용이 가리지 않게 합니다.
            setOnApplyWindowInsetsListener { view, insets ->
                val bars = insets.getInsets(
                    WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or
                        WindowInsets.Type.ime()
                )
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
                insets
            }
        })
        relabel()
        langThumb.translationX = if (english) segment.toFloat() else 0f
        // DecorView must exist before querying PhoneWindow's insets controller.
        window.decorView.windowInsetsController?.setSystemBarsAppearance(if (night) 0 else lightBars, lightBars)
    }

    private fun showManual(open: Boolean) {
        manualPanel.visibility = if (open) View.VISIBLE else View.GONE
        manualToggle.text = tr("세션 주소 직접 입력", "Enter session address") + if (open) " ▴" else " ▾"
    }

    private fun showLog(open: Boolean) {
        output.visibility = if (open) View.VISIBLE else View.GONE
        logToggle.text = if (open) tr("로그 접기 ▴", "Hide log ▴") else tr("자세히 보기 ▾", "Show details ▾")
    }

    // 실행과 무관한 안내(스캔 취소 등)는 버튼 아래 한 줄로 보여 줍니다.
    private fun say(ko: String, en: String) {
        noticeText = ko to en
        notice.text = tr(ko, en)
        notice.visibility = View.VISIBLE
    }

    private fun showCase() {
        val info = caseInfo ?: return
        caseLabel.text = tr("케이스", "Case") + " ${info[1]}/${info[2]} · ${info[3]}"
        caseLabel.visibility = View.VISIBLE
    }

    // 언어를 바꾸면 지금 보이는 문구를 모두 다시 씁니다. 실행 중에도 안전합니다.
    private fun relabel() {
        langKo.setTextColor(if (english) inkMuted else 0xFFFFFFFF.toInt())
        langEn.setTextColor(if (english) 0xFFFFFFFF.toInt() else inkMuted)
        for ((view, ko, en) in statics) view.text = tr(ko, en)
        input.hint = tr("QR 스캔 또는 세션 JSON 입력 (USB / HTTPS)",
            "Scan a QR or enter session JSON (USB / HTTPS)")
        showManual(manualPanel.visibility == View.VISIBLE)
        showLog(output.visibility == View.VISIBLE)
        val scanning = primary == Primary.SCAN && !scanButton.isEnabled
        setPrimary(primary, cancelling)
        if (scanning) {
            scanButton.isEnabled = false
            scanButton.alpha = 0.5f
        }
        for (i in stageRows.indices) paint(i, stageStates[i])
        showCase()
        noticeText?.let { notice.text = tr(it.first, it.second) }
        if (banner.visibility == View.VISIBLE) renderBanner()
    }

    private fun setPrimary(mode: Primary, cancelling: Boolean = false) {
        primary = mode
        this.cancelling = cancelling
        val filled = mode == Primary.SCAN
        scanButton.text = when (mode) {
            Primary.SCAN -> tr("QR 스캔", "Scan QR")
            Primary.CANCEL -> tr("취소", "Cancel")
            Primary.BUSY -> if (cancelling) tr("취소 중…", "Cancelling…") else tr("실행 중…", "Running…")
        }
        scanButton.setTextColor(if (filled) 0xFFFFFFFF.toInt() else ink)
        scanButton.background = GradientDrawable().apply {
            setColor(if (filled) accentFill else surface)
            cornerRadius = dp(8).toFloat()
            if (!filled) setStroke(dp(1), hairline)
        }
        scanButton.isEnabled = mode != Primary.BUSY
        scanButton.alpha = if (mode == Primary.BUSY) 0.5f else 1f
    }

    private fun log(message: String) {
        runOnUiThread {
            if (!isDestroyed) {
                output.append("$message\n")
                track(message)
            }
        }
    }

    private fun paint(index: Int, state: StageState) {
        stageStates[index] = state
        val row = stageRows[index]
        val color = when (state) {
            StageState.ACTIVE -> accent
            StageState.DONE -> success
            StageState.FAILED -> danger
            else -> inkMuted
        }
        row.mark.text = state.mark
        row.mark.setTextColor(color)
        row.name.setTextColor(
            if (state == StageState.PENDING || state == StageState.SKIPPED ||
                state == StageState.CANCELLED) inkMuted else ink
        )
        row.name.setTypeface(null, if (state == StageState.ACTIVE) Typeface.BOLD else Typeface.NORMAL)
        row.name.text = stageName(index)
        row.state.text = tr(state.ko, state.en)
    }

    // 지나온 단계 중 실제로 들어간 것은 완료, 들어가지 않은 것은 건너뜀으로 표시합니다.
    private fun enter(index: Int) {
        for (i in 0 until index) {
            when (stageStates[i]) {
                StageState.ACTIVE -> paint(i, StageState.DONE)
                StageState.PENDING -> paint(i, StageState.SKIPPED)
                else -> {}
            }
        }
        paint(index, StageState.ACTIVE)
        activeStage = index
    }

    private val caseStart = Regex("^\\[(\\d+)/(\\d+)] (.+) 시작$")
    private val suiteEnd = Regex("^SUITE (\\S+) / 통과 (\\d+) / 실패 (\\d+) / 미완료 (\\d+)$")

    // 원본 로그 문구를 읽어 단계 목록과 결과를 갱신합니다. 실행기 코드는 건드리지 않습니다.
    private fun track(message: String) {
        val case = caseStart.find(message)
        val suite = suiteEnd.find(message)
        when {
            message.startsWith("번들 색인 다운로드 중") -> enter(0)
            message.startsWith("다운로드·무결성 검사 완료") -> {
                paint(0, StageState.DONE)
                // 여기부터는 실행기 구간입니다. 중간에 끊으면 PC에 실패로 기록되므로 취소를 받지 않습니다.
                if (cancelRequested) {
                    cancelRequested = false
                    say("번들을 이미 다 받아 취소하지 못했습니다. 실행을 계속합니다.",
                        "The bundle was already downloaded, so it could not be cancelled. The run continues.")
                }
                setPrimary(Primary.BUSY)
            }
            case != null -> {
                caseInfo = case.groupValues
                showCase()
                for (i in 1..3) paint(i, StageState.PENDING)
                activeStage = -1
            }
            message.startsWith("EXECUTE") -> enter(1)
            message.startsWith("PROVE") -> enter(2)
            message.startsWith("UPLOAD") || message.startsWith("VERIFY") -> enter(3)
            message.startsWith("PASS PC 독립 검증") || message.startsWith("PASS TEST") -> passSeen = true
            suite != null -> suiteResult = suite
            message.startsWith("SUITE INCOMPLETE") -> suiteIncomplete = message
            message.startsWith("FAIL") -> {
                if (firstFailure == null) firstFailure = message
                if (message == "FAIL: $cancelMessage") cancelled = true
                if (activeStage >= 0) {
                    paint(activeStage, if (cancelled) StageState.CANCELLED else StageState.FAILED)
                }
            }
        }
    }

    private fun beginRun() {
        startedAt = SystemClock.elapsedRealtime()
        firstFailure = null
        cancelled = false
        cancelRequested = false
        passSeen = false
        suiteResult = null
        suiteIncomplete = null
        activeStage = -1
        caseInfo = null
        noticeText = null
        for (i in stageRows.indices) paint(i, StageState.PENDING)
        caseLabel.visibility = View.GONE
        banner.visibility = View.GONE
        notice.visibility = View.GONE
        progress.visibility = View.VISIBLE
        logToggle.visibility = View.VISIBLE
        showLog(false)
        showManual(false)
    }

    private fun finishRun() {
        finishedSeconds = String.format(
            java.util.Locale.US, "%.1f", (SystemClock.elapsedRealtime() - startedAt) / 1000.0
        )
        // 실패했을 때는 원인을 바로 볼 수 있게 로그를 펼칩니다.
        if (!renderBanner() && !cancelled) showLog(true)
    }

    // 결과 배너를 현재 언어로 그립니다. 통과 여부를 돌려줍니다.
    private fun renderBanner(): Boolean {
        val took = tr("${finishedSeconds}초", "${finishedSeconds}s")
        val suite = suiteResult
        val failure = firstFailure?.removePrefix("FAIL")?.trimStart(':', ' ')
        val passed: Boolean
        val title: String
        val detail: String
        when {
            cancelled -> {
                passed = false
                title = tr("취소됨", "Cancelled")
                detail = tr("번들 받기 단계에서 취소했습니다.", "Cancelled while getting the bundle.") + " · $took"
            }
            suite != null -> {
                passed = suite.groupValues[1] == "PASS"
                title = when (suite.groupValues[1]) {
                    "PASS" -> tr("통과", "Passed")
                    "INCOMPLETE" -> tr("미완료", "Incomplete")
                    else -> tr("실패", "Failed")
                }
                val counts = tr("통과", "Passed") + " ${suite.groupValues[2]} / " + tr("실패", "Failed") +
                    " ${suite.groupValues[3]} / " + tr("미완료", "Incomplete") + " ${suite.groupValues[4]} · $took"
                detail = if (passed || failure == null) counts else "$counts\n$failure"
            }
            suiteIncomplete != null -> {
                passed = false
                title = tr("미완료", "Incomplete")
                detail = checkNotNull(suiteIncomplete).removePrefix("SUITE INCOMPLETE / ") + " · $took"
            }
            failure != null -> {
                passed = false
                title = tr("실패", "Failed")
                val where = if (activeStage >= 0) stageName(activeStage) + tr(" 단계 · ", " stage · ") else ""
                detail = "$where$took\n$failure"
            }
            passSeen -> {
                passed = true
                title = tr("통과", "Passed")
                detail = tr("케이스 1개", "1 case") + " · $took"
            }
            else -> {
                passed = false
                title = tr("미완료", "Incomplete")
                detail = tr("결과를 확인하지 못했습니다. 로그를 확인하세요.", "No result was found. Check the log.") + " · $took"
            }
        }
        if (passed) {
            for (i in stageRows.indices) {
                if (stageStates[i] == StageState.ACTIVE) paint(i, StageState.DONE)
            }
        } else if (activeStage >= 0 && stageStates[activeStage] == StageState.ACTIVE) {
            paint(activeStage, StageState.FAILED)
        }
        val color = if (cancelled) inkMuted else if (passed) success else danger
        bannerTitle.text = (if (cancelled) "" else if (passed) "✓ " else "✕ ") + title
        bannerTitle.setTextColor(color)
        bannerDetail.text = detail
        banner.background = GradientDrawable().apply {
            setColor(surface)
            cornerRadius = dp(12).toFloat()
            setStroke(dp(1), color)
        }
        banner.visibility = View.VISIBLE
        return passed
    }

    private fun startCheck() {
        val supplied = input.text.toString().trim()
        if (supplied.isEmpty()) {
            showManual(true)
            input.error = tr("주소 또는 세션 JSON을 입력하세요.", "Enter an address or session JSON.")
            return
        }

        runButton.isEnabled = false
        output.text = ""
        beginRun()
        setPrimary(Primary.CANCEL)

        worker.execute {
            try {
                checkBundle(supplied)
            } catch (e: Exception) {
                // 예외에 세션 토큰이 포함된 URL이 들어가지 않도록 그대로 출력하지 않음.
                val reason = if (e is LabError) e.message
                    else "${e.javaClass.simpleName}: 연결 또는 파일 처리 실패"
                log("FAIL: $reason")
            } finally {
                runOnUiThread {
                    if (!isDestroyed) {
                        runButton.isEnabled = true
                        setPrimary(Primary.SCAN)
                        finishRun()
                    }
                }
            }
        }
    }

    private class LabError(message: String) : Exception(message)

    private fun ensure(ok: Boolean, message: String) {
        if (!ok) throw LabError(message)
    }

    private fun sha256(bytes: ByteArray): String =
        MessageDigest.getInstance("SHA-256").digest(bytes)
            .joinToString("") { "%02x".format(it.toInt() and 255) }

    private fun open(url: String): HttpURLConnection {
        val connection = URI(url).toURL().openConnection() as HttpURLConnection
        connection.connectTimeout = 10_000
        connection.readTimeout = 30_000
        NightPortNetwork.configure(connection)
        connection.requestMethod = "GET"
        return connection
    }

    private fun download(url: String, file: File, limit: Long): Long {
        val connection = open(url)
        try {
            val status = connection.responseCode
            ensure(status == 200, when (status) {
                401 -> "HTTP 401: 세션 주소 또는 토큰을 확인하세요."
                410 -> "HTTP 410: 세션이 만료됐습니다. 서버를 다시 실행하세요."
                else -> "HTTP $status: 다운로드 실패"
            })

            var count = 0L
            connection.inputStream.use { source ->
                file.outputStream().use { target ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        if (cancelRequested || Thread.currentThread().isInterrupted) {
                            throw LabError(cancelMessage)
                        }
                        val n = source.read(buffer)
                        if (n < 0) break
                        count += n
                        ensure(count <= limit, "파일이 허용 크기를 초과했습니다.")
                        target.write(buffer, 0, n)
                    }
                }
            }
            return count
        } finally {
            connection.disconnect()
        }
    }

    private fun fileHash(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { source ->
            val buffer = ByteArray(64 * 1024)
            while (true) {
                val n = source.read(buffer)
                if (n < 0) break
                digest.update(buffer, 0, n)
            }
        }
        return digest.digest().joinToString("") {
            "%02x".format(it.toInt() and 255)
        }
    }

    private fun checkBundle(supplied: String) {
        val session = if (supplied.startsWith("{")) JSONObject(supplied) else null

        if (session != null) {
            ensure(
                session.getString("protocol") == "midnight-mobile-test/2",
                "지원하지 않는 세션 프로토콜입니다."
            )
            ensure(
                session.getLong("expiresAt") > System.currentTimeMillis(),
                "세션이 만료됐습니다."
            )
        }

        val rawBase = session?.getString("base") ?: supplied
        val base = rawBase.trim().trimEnd('/').removeSuffix("/bundle")
        val uri = NightPortNetwork.session(base)
        ensure(uri.scheme != "https" || session != null,
            "무선 연결은 번들 해시가 포함된 QR 또는 세션 JSON을 사용하세요.")

        val expectedHash = session?.getString("bundleHash")
        if (expectedHash != null) {
            ensure(
                Regex("[0-9a-fA-F]{64}").matches(expectedHash),
                "세션의 bundleHash 형식이 잘못됐습니다."
            )
        }

        val folder = File(cacheDir, "nightport/${UUID.randomUUID()}")
        ensure(folder.mkdirs(), "임시 폴더 생성 실패")
        var complete = false

        try {
            log("번들 색인 다운로드 중…")
            val indexFile = File(folder, "bundle-index.json")
            download("$base/bundle", indexFile, 2L * 1024 * 1024)
            val bytes = indexFile.readBytes()
            val actualHash = sha256(bytes)

            if (expectedHash != null) {
                ensure(
                    actualHash.equals(expectedHash, ignoreCase = true),
                    "번들 색인 SHA-256 불일치"
                )
                log("PASS 세션의 번들 해시와 일치")
            } else {
                log("참고: URL만 입력하여 외부 기준 번들 해시 대조는 생략")
            }

            val index = JSONObject(String(bytes, Charsets.UTF_8))
            ensure(
                index.getString("protocol") == "midnight-mobile-test/2" &&
                    index.getInt("schema") == 2,
                "지원하지 않는 번들 형식입니다."
            )

            val compatibility = index.getJSONObject("compatibility")
            log("Compact: ${compatibility.optString("compactc")}")
            log("Runtime: ${compatibility.optString("compactRuntime")}")
            log("Kuira: ${compatibility.optString("kuira")}")
            log("버전 문자열은 표시만 하며 실행 호환성은 검증하지 않습니다.")

            val files = index.getJSONArray("files")
            ensure(files.length() in 1..1000, "파일 개수가 허용 범위를 벗어났습니다.")

            val paths = HashSet<String>()
            var total = 0L
            val artifactDir = File(folder, "files")
            ensure(artifactDir.mkdirs(), "파일 폴더 생성 실패")

            for (i in 0 until files.length()) {
                val item = files.getJSONObject(i)
                val relative = item.getString("path")

                ensure(
                    relative.isNotBlank() &&
                        !relative.startsWith("/") &&
                        !relative.contains("\\") &&
                        !relative.contains(":") &&
                        relative.none { it.code < 32 } &&
                        relative.split("/").none {
                            it.isEmpty() || it == "." || it == ".."
                        },
                    "안전하지 않은 파일 경로"
                )
                ensure(paths.add(relative), "중복 파일 경로")

                val size = item.getLong("bytes")
                ensure(size in 0..(128L * 1024 * 1024), "개별 파일 크기 제한 초과")
                total += size
                ensure(total <= 512L * 1024 * 1024, "번들 전체 크기 제한 초과")

                val expected = item.getString("sha256")
                ensure(
                    Regex("[0-9a-fA-F]{64}").matches(expected),
                    "파일 해시 형식 오류"
                )

                val destination = File(artifactDir, relative).canonicalFile
                ensure(
                    destination.path.startsWith(
                        artifactDir.canonicalPath + File.separator
                    ),
                    "파일 저장 경로가 번들 폴더를 벗어났습니다."
                )
                ensure(
                    destination.parentFile!!.isDirectory ||
                        destination.parentFile!!.mkdirs(),
                    "하위 폴더 생성 실패"
                )

                val encodedPath = URI(null, null, "/$relative", null)
                    .rawPath.removePrefix("/")
                val received = download(
                    "$base/files/$encodedPath", destination, size
                )

                ensure(received == size, "파일 크기 불일치: $relative")
                ensure(
                    fileHash(destination).equals(expected, ignoreCase = true),
                    "SHA-256 불일치: $relative"
                )
                log("PASS ${i + 1}/${files.length()}  $relative")
            }

            log("")
            log("다운로드·무결성 검사 완료")
            log("파일 ${files.length()}개 / $total bytes")
            log("테스트 케이스 ${index.getJSONArray("cases").length()}개")
            log("저장 위치: ${folder.absolutePath}")
            log("")
            complete = true
            NightPortRunner.run(applicationContext, folder, index, base) { message ->
                log(message)
            }
        } finally {
            // 검증 실패한 부분 다운로드만 폐기.
            if (!complete) folder.deleteRecursively()
        }
    }

    override fun onDestroy() {
        worker.shutdownNow()
        super.onDestroy()
    }
}
