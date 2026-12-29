package com.myportfy.media.application;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Derivadas por superfície (#1093), no padrão dos testes da #640. */
class ImageDeliveryTest {

    private static final String SAVED =
            "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v1234/myportfy/POST-abc.jpg";

    @Test
    void feedDerivaComTetoDe1200() {
        assertThat(ImageDelivery.derive(SAVED, ImageDelivery.Surface.FEED))
                .isEqualTo(
                        "https://res.cloudinary.com/demo/image/upload/c_limit,w_1200,f_auto,q_auto/v1234/myportfy/POST-abc.jpg");
    }

    @Test
    void detalheDerivaComTetoDe2048() {
        assertThat(ImageDelivery.derive(SAVED, ImageDelivery.Surface.DETAIL))
                .isEqualTo(
                        "https://res.cloudinary.com/demo/image/upload/c_limit,w_2048,f_auto,q_auto/v1234/myportfy/POST-abc.jpg");
    }

    @Test
    void portfolioPrincipalDerivaComTetoDe1600() {
        assertThat(ImageDelivery.derive(SAVED, ImageDelivery.Surface.PORTFOLIO_MAIN))
                .isEqualTo(
                        "https://res.cloudinary.com/demo/image/upload/c_limit,w_1600,f_auto,q_auto/v1234/myportfy/POST-abc.jpg");
    }

    @Test
    void portfolioMiniaturaDerivaComTetoDe800() {
        assertThat(ImageDelivery.derive(SAVED, ImageDelivery.Surface.PORTFOLIO_THUMBNAIL))
                .isEqualTo(
                        "https://res.cloudinary.com/demo/image/upload/c_limit,w_800,f_auto,q_auto/v1234/myportfy/POST-abc.jpg");
    }

    @Test
    void insereADerivadaQuandoNaoHaTransformacaoSalva() {
        String semTransformacao = "https://res.cloudinary.com/demo/image/upload/v99/myportfy/foto.png";
        assertThat(ImageDelivery.derive(semTransformacao, ImageDelivery.Surface.FEED))
                .isEqualTo(
                        "https://res.cloudinary.com/demo/image/upload/c_limit,w_1200,f_auto,q_auto/v99/myportfy/foto.png");
    }

    @Test
    void gifFicaForaDeQualquerDerivada() {
        String gif = "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto:best/v7/myportfy/anim.gif";
        for (ImageDelivery.Surface surface : ImageDelivery.Surface.values()) {
            assertThat(ImageDelivery.derive(gif, surface)).isEqualTo(gif);
        }
        String gifComQuery = gif + "?x=1";
        assertThat(ImageDelivery.derive(gifComQuery, ImageDelivery.Surface.FEED))
                .isEqualTo(gifComQuery);
    }

    @Test
    void urlDeOutroProvedorVoltaIntacta() {
        String s3 = "https://myportfy.s3.sa-east-1.amazonaws.com/myportfy/POST-abc.jpg";
        String externa = "https://cdn.exemplo.com/imagens/foto.jpg";
        String stub = "https://stub.local/qualquer.png";
        for (ImageDelivery.Surface surface : ImageDelivery.Surface.values()) {
            assertThat(ImageDelivery.derive(s3, surface)).isEqualTo(s3);
            assertThat(ImageDelivery.derive(externa, surface)).isEqualTo(externa);
            assertThat(ImageDelivery.derive(stub, surface)).isEqualTo(stub);
        }
    }

    @Test
    void nuloEVazioPassamDireto() {
        assertThat(ImageDelivery.derive(null, ImageDelivery.Surface.FEED)).isNull();
        assertThat(ImageDelivery.derive("", ImageDelivery.Surface.FEED)).isEqualTo("");
    }
}
