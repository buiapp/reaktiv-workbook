// Keep framework/app imports behind a catchable boundary: diagnostics run first.
window.dataworkbookStartup?.log('bootstrap-import', 'Loading application modules');
void import('./bootstrap')
  .then(({startApplication}) => {
    window.dataworkbookStartup?.log('bootstrap-start', 'Starting Angular');
    return startApplication();
  })
  .then(() => window.dataworkbookStartup?.ready())
  .catch(error => { console.error(error); window.dataworkbookStartup?.fail(error); });
