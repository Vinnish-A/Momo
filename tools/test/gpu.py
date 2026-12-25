"""开测试浏览器：WSL 里走真显卡，画面快几十倍，也不占满 CPU；没有显卡的机器用软件渲染。"""
import os


def launch(pw, headed=False):
    args = ["--autoplay-policy=no-user-gesture-required"]
    if not os.path.exists("/dev/dxg"):
        return pw.chromium.launch(headless=not headed, args=[*args, "--enable-unsafe-swiftshader"])
    return pw.chromium.launch(
        headless=not headed,
        args=[*args, "--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist"],
        env={**os.environ, "GALLIUM_DRIVER": "d3d12", "MESA_D3D12_DEFAULT_ADAPTER_NAME": "NVIDIA", "LD_LIBRARY_PATH": "/usr/lib/wsl/lib"},
    )
