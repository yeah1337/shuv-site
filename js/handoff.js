/*
  SHUV: the https -> shuv:// hand-off, shared by the three pages that do it.

  WHY A FILE AND NOT THREE INLINE SCRIPTS. It was three inline scripts,
  nearly identical, in web/open.html, web/reset.html and
  web/confirm-email.html. Two reasons they are one file now:

    1. The site sends a Content-Security-Policy with script-src 'self'
       (see web/netlify.toml). An inline <script> is not 'self'. The
       alternative was a sha256 hash per block in the policy, which works
       until somebody edits a block and does not update the hash, and then
       the password reset page silently stops forwarding. A reset link that
       quietly dies is the one failure on this site worth engineering
       against.
    2. Three copies of the same twelve lines is how they drift apart.

  WHAT THE HAND-OFF IS FOR. Mail clients will not carry a custom scheme:
  Gmail rewrites every href through its own https tracker and a shuv:// URL
  cannot be rewritten, Yahoo and Outlook strip unknown schemes outright. So
  the emails link to an https page here, and this page -- with the mail
  client out of the way -- sends the browser on to the app. For the reset
  and confirm links there is the second problem that the URL FRAGMENT does
  not survive the hop to a custom scheme on Chrome for Android, which is why
  the token travels in the QUERY string and why anything that did arrive in
  a fragment is appended as query below.

  CONFIGURED FROM THE SCRIPT TAG, so the page says what it is for:

    data-route="reset-password"   the shuv:// route to open, fixed.
    data-route-from-query="to"    instead, take the route from that query
                                  parameter, so the email decides. Falls
                                  back to home. data-route wins if both
                                  are set; with neither, home.
    data-forward="query"          pass this page's query string (and any
                                  fragment) on to the app. Omitted, nothing
                                  is forwarded.

  Save to: web/js/handoff.js
*/
(function () {
  /* document.currentScript is the <script> element being executed, which
     is where the configuration lives. It is set for an external classic
     script, which this is; null inside a module or an event handler,
     neither of which applies. The fallback keeps the page working rather
     than throwing if that ever stops being true. */
  var tag = document.currentScript;
  function conf(name) {
    return (tag && tag.getAttribute(name)) || '';
  }

  var query = window.location.search || '';
  var hash = window.location.hash ? window.location.hash.slice(1) : '';

  /* A route reaches an Android intent filter and an iOS URL handler, so
     it is held to lower case letters and hyphens whichever way it arrived.
     For the fixed routes that is belt and braces; for the one read out of
     the query string it is the check. */
  function clean(s) {
    return String(s || '').replace(/[^a-z-]/g, '');
  }

  var route = clean(conf('data-route'));
  var from = conf('data-route-from-query');
  if (!route && from) {
    /* open.html: the email decides where to land, so a later email can
       deep link somewhere other than home without this page changing. */
    var to = '';
    try {
      to = new URLSearchParams(query).get(from) || '';
    } catch (e) {
      to = '';
    }
    route = clean(to);
  }
  if (!route) route = 'home';

  var target = 'shuv://' + route;

  if (conf('data-forward') === 'query') {
    target += query;
    /* A fragment, if one did somehow arrive, is appended as query so it
       survives the next hop too. */
    if (hash) target += (query ? '&' : '?') + hash;
  }

  /* The visible button, for when the forward does not take: a desktop
     browser has no Shuv to open, and some in-app browsers refuse custom
     schemes without saying so. */
  var again = document.getElementById('again');
  if (again) again.setAttribute('href', target);

  try {
    window.location.replace(target);
  } catch (e) {
    /* Shown below. */
  }

  /* Still here a moment later means the hand-off did not take. */
  setTimeout(function () {
    var f = document.getElementById('fallback');
    /* Setting .style from script is CSSOM, not an inline style attribute,
       so style-src 'self' does not block it. */
    if (f) f.style.display = 'block';
  }, 1200);
}());
