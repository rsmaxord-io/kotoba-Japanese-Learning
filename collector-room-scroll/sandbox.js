// The pilot always joins the course's existing sandbox namespace, including direct links.
const pilotUrl = new URL(location.href);
if (pilotUrl.searchParams.get('sandbox') !== '1') {
  pilotUrl.searchParams.set('sandbox','1');
  history.replaceState(history.state,'',pilotUrl);
}
