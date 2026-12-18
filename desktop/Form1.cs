using System;
using System.Collections.Concurrent;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Net.Http.Headers;
using System.Text.Json;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Raiwave;

internal sealed class BoundedSubStream : Stream
{
    private readonly FileStream _inner;
    private readonly long _length;
    private long _position;

    public BoundedSubStream(string filePath, long start, long length)
    {
        _inner = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read);
        _inner.Seek(start, SeekOrigin.Begin);
        _length = length;
    }

    public override bool CanRead => true;
    public override bool CanSeek => false;
    public override bool CanWrite => false;
    public override long Length => _length;
    public override long Position
    {
        get => _position;
        set => throw new NotSupportedException();
    }

    public override int Read(byte[] buffer, int offset, int count)
    {
        long remaining = _length - _position;
        if (remaining <= 0) return 0;
        int toRead = (int)Math.Min(count, remaining);
        int read = _inner.Read(buffer, offset, toRead);
        _position += read;
        return read;
    }

    public override void Flush() { }
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();

    protected override void Dispose(bool disposing)
    {
        if (disposing) _inner.Dispose();
        base.Dispose(disposing);
    }
}

public partial class Form1 : Form
{
    private WebView2? _webView;
    private static readonly HttpClient _httpClient = new HttpClient();
    private readonly ConcurrentDictionary<string, CancellationTokenSource> _activeDownloads = new();
    private readonly ConcurrentDictionary<string, bool> _pausedDownloads = new();
    private string _offlineDir = "";
    private DateTime _lastOtaCheckUtc = DateTime.MinValue;

    public Form1()
    {
        InitializeComponent();
        ConfigureWindow();
        InitializeWebView();
        this.Activated += async (s, e) =>
        {
            if ((DateTime.UtcNow - _lastOtaCheckUtc).TotalSeconds >= 45 && _webView?.CoreWebView2 != null)
            {
                _lastOtaCheckUtc = DateTime.UtcNow;
                await EmitJsAsync("window.__raiwaveCheckOta && window.__raiwaveCheckOta(false);");
            }
        };
    }

    private void ConfigureWindow()
    {
        this.Text = "RAIWAVE — Feel Every Frequency | Developer: Kazi Raiyan";
        this.Size = new Size(1380, 880);
        this.MinimumSize = new Size(960, 640);
        this.StartPosition = FormStartPosition.CenterScreen;
        this.BackColor = Color.FromArgb(9, 13, 19); // Midnight Black #090D13

        // Load RAIWAVE icon for window titlebar and taskbar
        try
        {
            // 1. Extract associated icon from executable itself (works in single-file exe)
            string? exePath = Environment.ProcessPath ?? Application.ExecutablePath;
            if (!string.IsNullOrEmpty(exePath) && File.Exists(exePath))
            {
                var assocIcon = Icon.ExtractAssociatedIcon(exePath);
                if (assocIcon != null)
                {
                    this.Icon = assocIcon;
                }
            }
        }
        catch { }

        if (this.Icon == null)
        {
            try
            {
                // 2. Load from embedded resource stream
                using var stream = typeof(Form1).Assembly.GetManifestResourceStream("Raiwave.app.ico");
                if (stream != null)
                {
                    this.Icon = new Icon(stream);
                }
            }
            catch { }
        }

        if (this.Icon == null)
        {
            try
            {
                // 3. Fallback to loose app.ico beside executable
                string iconPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app.ico");
                if (File.Exists(iconPath))
                {
                    this.Icon = new Icon(iconPath);
                }
            }
            catch { }
        }
    }

    private async void InitializeWebView()
    {
        _webView = new WebView2
        {
            Dock = DockStyle.Fill,
            BackColor = Color.FromArgb(9, 13, 19)
        };

        this.Controls.Add(_webView);

        try
        {
            // Persistent user data folder for Gmail login, recordings, and playlists
            string userDataFolder = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "RAIWAVE",
                "UserData"
            );
            Directory.CreateDirectory(userDataFolder);
            _offlineDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "RAIWAVE",
                "OfflineAudio"
            );
            Directory.CreateDirectory(_offlineDir);

            var env = await CoreWebView2Environment.CreateAsync(null, userDataFolder);
            await _webView.EnsureCoreWebView2Async(env);

            _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;
            _webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
            _webView.CoreWebView2.Settings.IsZoomControlEnabled = false;
            _webView.CoreWebView2.Settings.UserAgent += " RAIWAVE-Desktop-Standalone";

            _webView.CoreWebView2.AddWebResourceRequestedFilter("https://raiwave-offline.local/*", CoreWebView2WebResourceContext.All);
            _webView.CoreWebView2.WebResourceRequested += (s, args) =>
            {
                try
                {
                    var uri = new Uri(args.Request.Uri);
                    if (uri.Host == "raiwave-offline.local" && uri.AbsolutePath.StartsWith("/track/"))
                    {
                        var safeId = SanitizeId(uri.AbsolutePath.Substring("/track/".Length));
                        var filePath = Path.Combine(_offlineDir, safeId + ".audio");
                        if (File.Exists(filePath))
                        {
                            var fileInfo = new FileInfo(filePath);
                            long totalLen = fileInfo.Length;
                            if (totalLen > 1024)
                            {
                                string? rangeHeader = null;
                                if (args.Request.Headers.Contains("Range"))
                                {
                                    rangeHeader = args.Request.Headers.GetHeader("Range");
                                }

                                if (!string.IsNullOrEmpty(rangeHeader) && rangeHeader.StartsWith("bytes="))
                                {
                                    var rangeSpec = rangeHeader.Substring("bytes=".Length).Split(',')[0].Trim();
                                    var parts = rangeSpec.Split('-');
                                    long start = string.IsNullOrEmpty(parts[0]) ? 0 : long.Parse(parts[0]);
                                    long end = (parts.Length > 1 && !string.IsNullOrEmpty(parts[1])) ? long.Parse(parts[1]) : (totalLen - 1);
                                    start = Math.Max(0, Math.Min(start, totalLen - 1));
                                    end = Math.Max(start, Math.Min(end, totalLen - 1));
                                    long sliceLen = end - start + 1;

                                    var subStream = new BoundedSubStream(filePath, start, sliceLen);
                                    args.Response = _webView.CoreWebView2.Environment.CreateWebResourceResponse(
                                        subStream, 206, "Partial Content",
                                        $"Content-Type: audio/mpeg\r\nAccept-Ranges: bytes\r\nAccess-Control-Allow-Origin: *\r\nContent-Range: bytes {start}-{end}/{totalLen}\r\nContent-Length: {sliceLen}"
                                    );
                                    return;
                                }

                                var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read);
                                var response = _webView.CoreWebView2.Environment.CreateWebResourceResponse(
                                    stream, 200, "OK",
                                    $"Content-Type: audio/mpeg\r\nAccept-Ranges: bytes\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {totalLen}"
                                );
                                args.Response = response;
                                return;
                            }
                        }
                        args.Response = _webView.CoreWebView2.Environment.CreateWebResourceResponse(null, 404, "Not Found", "");
                    }
                }
                catch { }
            };

            _webView.CoreWebView2.WebMessageReceived += async (s, args) =>
            {
                try
                {
                    using var doc = JsonDocument.Parse(args.WebMessageAsJson);
                    var root = doc.RootElement;
                    if (!root.TryGetProperty("action", out var actionProp)) return;
                    var action = actionProp.GetString();
                    var trackId = root.TryGetProperty("trackId", out var idProp) ? (idProp.GetString() ?? "") : "";
                    var audioUrl = root.TryGetProperty("audioUrl", out var urlProp) ? (urlProp.GetString() ?? "") : "";

                    if (action == "downloadOfflineAudio")
                    {
                        _ = DownloadDesktopAudioAsync(trackId, audioUrl);
                    }
                    else if (action == "pauseOfflineAudio")
                    {
                        var safeId = SanitizeId(trackId);
                        _pausedDownloads[safeId] = true;
                        if (_activeDownloads.TryGetValue(safeId, out var cts)) cts.Cancel();
                    }
                    else if (action == "cancelOfflineAudio")
                    {
                        var safeId = SanitizeId(trackId);
                        _pausedDownloads.TryRemove(safeId, out _);
                        if (_activeDownloads.TryRemove(safeId, out var cts))
                        {
                            cts.Cancel();
                        }
                        else
                        {
                            var tmpPath = Path.Combine(_offlineDir, safeId + ".tmp");
                            try { if (File.Exists(tmpPath)) File.Delete(tmpPath); } catch { }
                        }
                    }
                    else if (action == "deleteOfflineAudio")
                    {
                        var safeId = SanitizeId(trackId);
                        _pausedDownloads.TryRemove(safeId, out _);
                        var path = Path.Combine(_offlineDir, safeId + ".audio");
                        var tmpPath = Path.Combine(_offlineDir, safeId + ".tmp");
                        try { if (File.Exists(tmpPath)) File.Delete(tmpPath); } catch { }
                        try { if (File.Exists(path)) File.Delete(path); } catch { }
                    }
                    else if (action == "checkOfflineAudio")
                    {
                        var safeId = SanitizeId(trackId);
                        var path = Path.Combine(_offlineDir, safeId + ".audio");
                        var info = new FileInfo(path);
                        bool exists = info.Exists && info.Length > 1024;
                        string localUrl = exists ? $"https://raiwave-offline.local/track/{safeId}" : "";
                        await EmitJsAsync($"window.__raiwaveDesktopAudioCheck && window.__raiwaveDesktopAudioCheck({JsonSerializer.Serialize(trackId)}, {(exists ? "true" : "false")}, {(exists ? info.Length : 0)}, {JsonSerializer.Serialize(localUrl)})");
                    }
                    else if (action == "otaReload")
                    {
                        if (_webView?.CoreWebView2 != null)
                        {
                            // Clear ONLY HTTP disk cache while preserving localStorage, IndexedDB, and OfflineAudio
                            await _webView.CoreWebView2.Profile.ClearBrowsingDataAsync(CoreWebView2BrowsingDataKinds.DiskCache);
                            _webView.CoreWebView2.Reload();
                        }
                    }
                }
                catch { }
            };

            // Open external links outside RAIWAVE / YouTube in system default browser
            _webView.CoreWebView2.NavigationStarting += (s, args) =>
            {
                try
                {
                    if (string.IsNullOrEmpty(args.Uri)) return;
                    if (!Uri.TryCreate(args.Uri, UriKind.Absolute, out var navUri)) return;
                    if (navUri.Scheme != "http" && navUri.Scheme != "https") return;
                    string host = navUri.Host.ToLowerInvariant();
                    if (host.Contains("raiwave.vercel.app") ||
                        host.Contains("youtube.com") ||
                        host.Contains("youtube-nocookie.com") ||
                        host.Contains("youtu.be") ||
                        host.Contains("googlevideo.com") ||
                        host.Contains("raiwave-offline.local"))
                    {
                        return;
                    }
                    args.Cancel = true;
                    Process.Start(new ProcessStartInfo(args.Uri) { UseShellExecute = true });
                }
                catch { }
            };

            // Direct standalone desktop music player application
            _webView.CoreWebView2.Navigate("https://raiwave.vercel.app/#app");
        }
        catch (Exception ex)
        {
            MessageBox.Show(
                $"Could not initialize RAIWAVE desktop audio engine: {ex.Message}\n\nPlease ensure Microsoft Edge WebView2 is installed.",
                "RAIWAVE Audio Engine Error",
                MessageBoxButtons.OK,
                MessageBoxIcon.Error
            );
        }
    }

    private static string SanitizeId(string id) => Regex.Replace(id ?? "unknown", @"[^a-zA-Z0-9._-]", "_");

    private Task EmitJsAsync(string script)
    {
        if (this.IsDisposed || _webView?.CoreWebView2 == null) return Task.CompletedTask;
        try
        {
            this.BeginInvoke(() =>
            {
                if (!this.IsDisposed && _webView?.CoreWebView2 != null)
                {
                    _ = _webView.CoreWebView2.ExecuteScriptAsync(script);
                }
            });
        }
        catch { }
        return Task.CompletedTask;
    }

    private async Task DownloadDesktopAudioAsync(string trackId, string audioUrl)
    {
        if (string.IsNullOrEmpty(trackId) || string.IsNullOrEmpty(audioUrl) ||
            !(audioUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || audioUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase)))
        {
            await EmitJsAsync($"window.__raiwaveNativeDownloadComplete && window.__raiwaveNativeDownloadComplete({JsonSerializer.Serialize(trackId)}, false, 'Unsupported or missing audio URL', 0, '')");
            return;
        }

        var safeId = SanitizeId(trackId);
        var finalPath = Path.Combine(_offlineDir, safeId + ".audio");
        var tmpPath = Path.Combine(_offlineDir, safeId + ".tmp");

        if (File.Exists(finalPath) && new FileInfo(finalPath).Length > 1024)
        {
            var len = new FileInfo(finalPath).Length;
            await EmitJsAsync($"window.__raiwaveNativeDownloadComplete && window.__raiwaveNativeDownloadComplete({JsonSerializer.Serialize(trackId)}, true, '', {len}, {JsonSerializer.Serialize($"https://raiwave-offline.local/track/{safeId}")})");
            return;
        }

        if (_activeDownloads.TryRemove(safeId, out var oldCts)) oldCts.Cancel();
        _pausedDownloads.TryRemove(safeId, out _);
        var cts = new CancellationTokenSource();
        _activeDownloads[safeId] = cts;

        try
        {
            long existingOffset = 0;
            if (File.Exists(tmpPath))
            {
                var tmpPartial = new FileInfo(tmpPath);
                if (tmpPartial.Length > 0) existingOffset = tmpPartial.Length;
            }

            using var request = new HttpRequestMessage(HttpMethod.Get, audioUrl);
            if (existingOffset > 0)
            {
                request.Headers.Range = new RangeHeaderValue(existingOffset, null);
            }

            using var resp = await _httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cts.Token);
            if (!resp.IsSuccessStatusCode) throw new Exception($"HTTP {(int)resp.StatusCode}");

            string? mediaType = resp.Content.Headers.ContentType?.MediaType?.ToLowerInvariant();
            if (!string.IsNullOrEmpty(mediaType) && (mediaType.Contains("text/html") || mediaType.Contains("application/xhtml")))
            {
                throw new Exception("Source returned web page instead of playable audio");
            }

            bool isResume = resp.StatusCode == System.Net.HttpStatusCode.PartialContent && existingOffset > 0;
            if (!isResume) existingOffset = 0;

            var contentLen = resp.Content.Headers.ContentLength ?? -1;
            long totalBytes = contentLen > 0 ? existingOffset + contentLen : -1;

            using (var input = await resp.Content.ReadAsStreamAsync(cts.Token))
            using (var output = new FileStream(tmpPath, isResume ? FileMode.Append : FileMode.Create, FileAccess.Write, FileShare.None))
            {
                var buffer = new byte[16384];
                long downloaded = existingOffset;
                int lastPct = -1;
                int read;
                while ((read = await input.ReadAsync(buffer, 0, buffer.Length, cts.Token)) > 0)
                {
                    await output.WriteAsync(buffer, 0, read, cts.Token);
                    downloaded += read;
                    if (totalBytes > 0)
                    {
                        int pct = (int)Math.Min(99, (downloaded * 100L) / totalBytes);
                        if (pct != lastPct)
                        {
                            lastPct = pct;
                            await EmitJsAsync($"window.__raiwaveNativeDownloadProgress && window.__raiwaveNativeDownloadProgress({JsonSerializer.Serialize(trackId)}, {pct}, {downloaded}, {totalBytes})");
                        }
                    }
                }
                await output.FlushAsync(cts.Token);
            }

            var tmpInfo = new FileInfo(tmpPath);
            if (!tmpInfo.Exists || tmpInfo.Length <= 1024 || (totalBytes > 0 && tmpInfo.Length < totalBytes))
            {
                throw new Exception("Incomplete audio download");
            }

            File.Move(tmpPath, finalPath, true);
            await EmitJsAsync($"window.__raiwaveNativeDownloadComplete && window.__raiwaveNativeDownloadComplete({JsonSerializer.Serialize(trackId)}, true, '', {tmpInfo.Length}, {JsonSerializer.Serialize($"https://raiwave-offline.local/track/{safeId}")})");
        }
        catch (OperationCanceledException)
        {
            bool isPaused = _pausedDownloads.TryRemove(safeId, out _);
            if (!isPaused)
            {
                try { if (File.Exists(tmpPath)) File.Delete(tmpPath); } catch { }
            }
            long partialLen = File.Exists(tmpPath) ? new FileInfo(tmpPath).Length : 0;
            await EmitJsAsync($"window.__raiwaveNativeDownloadComplete && window.__raiwaveNativeDownloadComplete({JsonSerializer.Serialize(trackId)}, false, '{(isPaused ? "paused" : "cancelled")}', {partialLen}, '')");
        }
        catch (Exception ex)
        {
            long partialLen = File.Exists(tmpPath) ? new FileInfo(tmpPath).Length : 0;
            await EmitJsAsync($"window.__raiwaveNativeDownloadComplete && window.__raiwaveNativeDownloadComplete({JsonSerializer.Serialize(trackId)}, false, {JsonSerializer.Serialize(ex.Message)}, {partialLen}, '')");
        }
        finally
        {
            _activeDownloads.TryRemove(safeId, out _);
        }
    }

    protected override void OnFormClosed(FormClosedEventArgs e)
    {
        foreach (var entry in _activeDownloads)
        {
            _pausedDownloads[entry.Key] = true;
            try { entry.Value.Cancel(); } catch { }
        }
        _activeDownloads.Clear();
        base.OnFormClosed(e);
    }
}
