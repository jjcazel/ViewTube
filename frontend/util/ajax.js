// jquery-rails returns a jqXHR/Deferred, not a native Promise. Adapt just
// its settlement interface; jQuery UJS still supplies the CSRF header.
export default function ajax(options) {
  return new Promise((resolve, reject) => {
    $.ajax(options).then(resolve, reject);
  });
}
