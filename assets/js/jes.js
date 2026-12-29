/* Jes Design: lista de proyectos, aparición al bajar, contacto y animación de portada. */
( () => {
	const quieto = matchMedia( '(prefers-reduced-motion: reduce)' ).matches;

	/* Proyectos: al pasar por un nombre cambia la imagen */
	document.querySelectorAll( '.lista .wp-block-post-template' ).forEach( ( lista ) => {
		const items = [ ...lista.children ];
		const activar = ( item ) => items.forEach( ( i ) => i.classList.toggle( 'activa', i === item ) );
		items.forEach( ( item ) => {
			const titulo = item.querySelector( 'h3' );
			titulo?.addEventListener( 'pointerenter', () => activar( item ) );
			titulo?.addEventListener( 'focusin', () => activar( item ) );
		} );
		if ( items[ 0 ] ) activar( items[ 0 ] );
	} );

	/* Contacto: si se llega desde un servicio, aparece ya elegido */
	const servicio = new URLSearchParams( location.search ).get( 'servicio' );
	const campo = document.getElementById( 'jes-servicio' );
	if ( servicio && campo && [ ...campo.options ].some( ( o ) => o.value === servicio ) ) campo.value = servicio;
	if ( campo ) document.querySelectorAll( 'a[href*="servicio="]' ).forEach( ( a ) => a.addEventListener( 'click', () => {
		campo.value = new URL( a.href ).searchParams.get( 'servicio' );
	} ) );
	/* En la propia página se baja al formulario sin volver a cargar */
	const contacto = campo && campo.closest( '.contacto' );
	if ( contacto ) document.querySelectorAll( `a[href$="#${ contacto.id }"]` ).forEach( ( a ) => a.addEventListener( 'click', ( e ) => {
		if ( e.metaKey || e.ctrlKey || e.shiftKey ) return;
		e.preventDefault();
		history.replaceState( null, '', '#' + contacto.id );
		contacto.scrollIntoView();
		document.getElementById( 'jes-nombre' ).focus( { preventScroll: true } );
	} ) );

	/* Aparición suave: solo lo que aún no se ve al cargar */
	if ( ! quieto && 'IntersectionObserver' in window ) {
		const vigia = new IntersectionObserver( ( entradas ) => entradas.forEach( ( e ) => {
			if ( ! e.isIntersecting ) return;
			e.target.classList.add( 'dentro' );
			vigia.unobserve( e.target );
			e.target.addEventListener( 'transitionend', ( t ) => {
				if ( t.target === e.target && t.propertyName === 'transform' ) e.target.classList.remove( 'entra', 'dentro' );
			} );
		} ), { rootMargin: '0px 0px -8% 0px' } );
		document.querySelectorAll( '.sec > h2, .lista, .tarjeta, .paso, .sobre-mi .wp-block-column, .respuestas' ).forEach( ( el ) => {
			if ( el.getBoundingClientRect().top < innerHeight ) return;
			el.classList.add( 'entra' );
			vigia.observe( el );
		} );
	}

	/* La palabra de Servicios solo se mueve cuando la sección está a la vista */
	const servicios = document.querySelector( '.servicios' );
	if ( servicios ) new IntersectionObserver( ( [ e ] ) => servicios.classList.toggle( 'fuera', ! e.isIntersecting ) ).observe( servicios );

	/*
	 * Animación de la portada, hecha en After Effects.
	 * El vídeo lleva la imagen arriba y su transparencia abajo; aquí se juntan en un lienzo,
	 * así funciona igual en Safari, Chrome y Firefox. Se reproduce una vez y acaba en el logo.
	 */
	const caja = document.querySelector( '.animacion' );
	const foto = caja && caja.querySelector( 'img[data-video]' );
	if ( ! foto || quieto ) return;

	const lienzo = document.createElement( 'canvas' );
	lienzo.width = 1080;
	lienzo.height = 810;
	lienzo.setAttribute( 'aria-hidden', 'true' );
	const gl = lienzo.getContext( 'webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true } );
	if ( ! gl ) return;

	const sombreador = ( tipo, codigo ) => { const s = gl.createShader( tipo ); gl.shaderSource( s, codigo ); gl.compileShader( s ); return s; };
	const programa = gl.createProgram();
	gl.attachShader( programa, sombreador( gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}' ) );
	gl.attachShader( programa, sombreador( gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 u;uniform sampler2D v;void main(){float y=clamp(u.y,.002,.998)*.5;float a=clamp((texture2D(v,vec2(u.x,y+.5)).g-.012)/.976,0.,1.);gl_FragColor=vec4(min(texture2D(v,vec2(u.x,y)).rgb,vec3(a)),a);}' ) );
	gl.linkProgram( programa );
	if ( ! gl.getProgramParameter( programa, gl.LINK_STATUS ) ) return;
	gl.useProgram( programa );
	gl.bindBuffer( gl.ARRAY_BUFFER, gl.createBuffer() );
	gl.bufferData( gl.ARRAY_BUFFER, new Float32Array( [ -1, -1, 1, -1, -1, 1, 1, 1 ] ), gl.STATIC_DRAW );
	const p = gl.getAttribLocation( programa, 'p' );
	gl.enableVertexAttribArray( p );
	gl.vertexAttribPointer( p, 2, gl.FLOAT, false, 0, 0 );
	gl.bindTexture( gl.TEXTURE_2D, gl.createTexture() );
	for ( const [ k, v ] of [ [ gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE ], [ gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE ], [ gl.TEXTURE_MIN_FILTER, gl.LINEAR ], [ gl.TEXTURE_MAG_FILTER, gl.LINEAR ] ] ) gl.texParameteri( gl.TEXTURE_2D, k, v );

	const video = document.createElement( 'video' );
	video.muted = true;
	video.playsInline = true;
	video.preload = 'auto';

	let visible = false, listo = false, fallo = false;
	const pintar = () => {
		if ( fallo || video.readyState < 2 ) return;
		try {
			gl.texImage2D( gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video );
			gl.drawArrays( gl.TRIANGLE_STRIP, 0, 4 );
			if ( ! listo ) { listo = true; foto.replaceWith( lienzo ); }
		} catch ( e ) {
			fallo = true;
			if ( ! listo ) foto.src = foto.dataset.final;
		}
	};
	const paso = () => { pintar(); if ( ! video.paused && ! video.ended ) requestAnimationFrame( paso ); };
	const mover = () => {
		if ( visible && ! video.ended ) video.play().catch( () => {} );
		else video.pause();
	};
	video.addEventListener( 'playing', paso );
	video.addEventListener( 'ended', pintar );

	/* Se descarga entero antes de empezar para que no se corte a mitad */
	fetch( foto.dataset.video )
		.then( ( r ) => { if ( ! r.ok ) throw r.status; return r.blob(); } )
		.then( ( b ) => {
			video.src = URL.createObjectURL( b );
			new IntersectionObserver( ( [ e ] ) => { visible = e.isIntersecting; mover(); }, { threshold: .25 } ).observe( caja );
		} )
		.catch( () => { foto.src = foto.dataset.final; } );
} )();
