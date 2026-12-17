const ByteArray = imports.byteArray;
const Desklet = imports.ui.desklet;
const Gio = imports.gi.Gio;
const GLib = imports.gi.GLib;
const Mainloop = imports.mainloop;
const St = imports.gi.St;
const Tooltips = imports.ui.tooltips;

const WAN_IP_URL = "https://myip.dk/api/raw-ip";

class LocalIpDesklet extends Desklet.Desklet {
    constructor(metadata, desklet_id) {
        super(metadata, desklet_id);

        this._removed = false;
        this._refreshTimeout = 0;
        this._wanRequestSerial = 0;
        this._wanProcess = null;
        this._localAddress = null;
        this._wanAddress = null;
        this._localUpdated = null;
        this._wanUpdated = null;

        this._content = new St.BoxLayout({ vertical: true });
        this._dragHandle = new St.Label({
            text: "Flyt",
            style_class: "drag-handle"
        });
        this._content.add(this._dragHandle);
        this._localButton = this._createAddressButton(
            "Lokal: Finder adresse...",
            () => this._copyAddress(this._localAddress)
        );
        this._wanButton = this._createAddressButton(
            "WAN: Henter adresse...",
            () => this._copyAddress(this._wanAddress)
        );
        this._content.add(this._localButton);
        this._content.add(this._wanButton);

        this._refreshButton = new St.Button({ style_class: "refresh-button" });
        this._refreshButton.connect("clicked", () => this._refreshAddresses());
        this._refreshButton.child = new St.Icon({
            style_class: "refresh-icon",
            icon_type: St.IconType.SYMBOLIC,
            icon_name: "view-refresh-symbolic",
            icon_size: 16
        });
        this._content.add(this._refreshButton);
        this._refreshTooltip = new Tooltips.Tooltip(this._refreshButton, "");
        this._updateRefreshTooltip();

        this.setContent(this._content);
        this.setHeader(_("IP-adresser"));
    }

    _createAddressButton(label, callback) {
        const button = new St.Button({
            label,
            style_class: "ip-button"
        });
        button.connect("clicked", callback);
        return button;
    }

    on_desklet_added_to_desktop() {
        this._refreshAddresses();
        this._refreshTimeout = Mainloop.timeout_add_seconds(10, () => {
            this._updateLocalAddress();
            return !this._removed;
        });
    }

    on_desklet_removed() {
        this._removed = true;

        if (this._refreshTimeout !== 0) {
            Mainloop.source_remove(this._refreshTimeout);
            this._refreshTimeout = 0;
        }
        this._wanRequestSerial++;
        if (this._wanProcess !== null) {
            this._wanProcess.force_exit();
            this._wanProcess = null;
        }
    }

    _refreshAddresses() {
        this._updateLocalAddress();
        this._updateWanAddress();
    }

    _updateLocalAddress() {
        const [success, stdout, stderr, status] = GLib.spawn_command_line_sync(
            "ip -4 -o addr show scope global"
        );

        if (!success || status !== 0) {
            global.logError("Local IP desklet: could not read IPv4 addresses: " +
                ByteArray.toString(stderr));
            this._localAddress = null;
            this._localButton.set_label("Lokal: Kunne ikke læse adressen");
            return;
        }

        const output = ByteArray.toString(stdout);
        const match = output.match(/\binet\s+(\d{1,3}(?:\.\d{1,3}){3})\//);
        this._localAddress = match ? match[1] : null;
        this._localButton.set_label(this._localAddress
            ? "Lokal: " + this._localAddress
            : "Lokal: Ingen forbindelse");
        if (this._localAddress) {
            this._localUpdated = this._currentTime();
            this._updateRefreshTooltip();
        }
    }

    _updateWanAddress() {
        if (this._wanProcess !== null) {
            return;
        }

        const requestSerial = ++this._wanRequestSerial;
        this._wanAddress = null;
        this._wanButton.set_label("WAN: Henter adresse...");
        let process;
        try {
            process = Gio.Subprocess.new(
                ["curl", "-q", "-4", "--fail", "--silent", "--show-error",
                    "--max-time", "10", WAN_IP_URL],
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE
            );
        } catch (error) {
            this._showWanError(requestSerial, error.message);
            return;
        }

        this._wanProcess = process;
        process.communicate_utf8_async(
            null,
            null,
            (subprocess, result) => {
                try {
                    const [, stdout, stderr] = subprocess.communicate_utf8_finish(result);
                    if (this._removed || requestSerial !== this._wanRequestSerial) {
                        return;
                    }
                    if (!subprocess.get_successful()) {
                        this._showWanError(requestSerial, stderr.trim() ||
                            "curl exited with status " + subprocess.get_exit_status());
                        return;
                    }
                    this._setWanAddress(requestSerial, stdout);
                } catch (error) {
                    if (!this._removed && requestSerial === this._wanRequestSerial) {
                        this._showWanError(requestSerial, error.message);
                    }
                } finally {
                    if (this._wanProcess === process) {
                        this._wanProcess = null;
                    }
                }
            }
        );
    }

    _setWanAddress(requestSerial, response) {
        if (this._removed || requestSerial !== this._wanRequestSerial) {
            return;
        }

        const address = typeof response === "string"
            ? response.trim()
            : ByteArray.toString(response).trim();
        const octets = address.split(".");
        const isIPv4 = octets.length === 4 && octets.every((octet) =>
            /^\d{1,3}$/.test(octet) &&
            Number(octet) >= 0 &&
            Number(octet) <= 255
        );

        if (!isIPv4) {
            this._showWanError(requestSerial, "Invalid IPv4 response");
            return;
        }

        this._wanAddress = address;
        this._wanButton.set_label("WAN: " + address);
        this._wanUpdated = this._currentTime();
        this._updateRefreshTooltip();
    }

    _showWanError(requestSerial, details) {
        if (this._removed || requestSerial !== this._wanRequestSerial) {
            return;
        }

        global.logError("Local IP desklet: could not read WAN IPv4 address: " +
            details);
        this._wanAddress = null;
        this._wanButton.set_label("WAN: Kunne ikke hente adressen");
    }

    _copyAddress(address) {
        if (address) {
            St.Clipboard.get_default().set_text(
                St.ClipboardType.CLIPBOARD,
                address
            );
        }
    }

    _currentTime() {
        return GLib.DateTime.new_now_local().format("%d-%m-%Y %H:%M:%S");
    }

    _updateRefreshTooltip() {
        this._refreshTooltip.set_text(
            "Opdater IP-adresser\nSeneste vellykkede opslag:\nLokal: " +
            (this._localUpdated || "Ikke hentet") + "\nWAN: " +
            (this._wanUpdated || "Ikke hentet")
        );
    }
}

function main(metadata, desklet_id) {
    return new LocalIpDesklet(metadata, desklet_id);
}
