@extends('layout.master')

@section('body')
<main id="main" class="wrap">
  <h1>CV en actualización</h1>
  <p>El documento se está actualizando. Puedes comunicarte por el contacto comercial.</p>
  <p lang="en">CV update in progress. You can use the commercial contact below.</p>
  <p><a data-work-contact="tel"><span data-contact-number>Contacto comercial</span></a></p>
  <p><a data-work-contact="whatsapp">WhatsApp</a></p>
  <noscript>El contacto comercial por teléfono y WhatsApp requiere JavaScript.</noscript>
  <p><a href="{{ route('home.es') }}">Volver al portafolio</a></p>
</main>
@endsection
