import rxjs from "../lib/rx.js";
import ajax from "../lib/ajax.js";
import { AjaxError } from "../lib/error.js";
import { forwardURLParams } from "../lib/path.js";

export function getSession() {
    const preflight = window.__SESSION_PREFLIGHT__;
    if (preflight && preflight.url === withShare("api/session")) {
        // the document started this request before the app was even loaded,
        // reuse its result instead of paying another round trip
        return rxjs.from(preflight.promise).pipe(
            rxjs.mergeMap((res) => {
                if (!res || !res.body) return requestSession();
                if (res.body.status !== "ok") {
                    return rxjs.throwError(() => new AjaxError("Unauthorized", { status: res.status }, "UNAUTHORIZED"));
                }
                return rxjs.of(res.body.result);
            }),
            rxjs.tap(({ authorization }) => {
                if (authorization) window.BEARER_TOKEN = authorization;
            }),
        );
    }
    return requestSession();
}

function requestSession() {
    return ajax({
        url: withShare("api/session"),
        method: "GET",
        responseType: "json"
    }).pipe(
        rxjs.map(({ responseJSON }) => responseJSON.result),
        rxjs.tap(({ authorization }) => {
            if (authorization) window.BEARER_TOKEN = authorization;
        }),
    );
}

export function createSession(authenticationRequest) {
    delete window.__SESSION_PREFLIGHT__;
    return ajax({
        method: "POST",
        url: withShare("api/session"),
        body: authenticationRequest,
        responseType: "json",
    }).pipe(
        rxjs.tap(({ responseHeaders }) => {
            if (responseHeaders.bearer) window.BEARER_TOKEN = responseHeaders.bearer; // see ctrl_boot_frontoffice.js -> setup_iframe
        }),
        rxjs.map(({ responseJSON }) => responseJSON.result),
    );
}

export function deleteSession() {
    delete window.__SESSION_PREFLIGHT__;
    return ajax({
        url: withShare("api/session"),
        method: "DELETE"
    }).pipe(rxjs.tap(() => {
        delete window.BEARER_TOKEN;
    }));
}

window.addEventListener("pagechange", async() => {
    if (location.hash === "") return; // happy path
    const token = new URLSearchParams(location.hash.replace(new RegExp("^#"), "?")).get("bearer");
    if (token) window.BEARER_TOKEN = token;
});

const withShare = (url) => forwardURLParams(url, ["share"]);
