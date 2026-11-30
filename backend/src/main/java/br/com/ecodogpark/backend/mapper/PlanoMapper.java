package br.com.ecodogpark.backend.mapper;

import br.com.ecodogpark.backend.dto.PlanoDTO.request.AtualizarPlanoRequest;
import br.com.ecodogpark.backend.dto.PlanoDTO.request.CriarPlanoRequest;
import br.com.ecodogpark.backend.dto.PlanoDTO.response.PlanoResponse;
import br.com.ecodogpark.backend.entity.ServicosEntity;
import br.com.ecodogpark.backend.enums.CategoriaServico;
import br.com.ecodogpark.backend.enums.ModalidadeServico;
import java.math.BigDecimal;

public final class PlanoMapper {
    private PlanoMapper() {
    }

    public static ServicosEntity paraEntity(CriarPlanoRequest request) {
        ServicosEntity servico = new ServicosEntity();
        preencherDadosCadastrais(servico, request.nome(), request.categoria(), request.modalidade(),
                request.frequencia(), request.valor());
        servico.setStatus(request.status());
        return servico;
    }

    public static void atualizarEntity(ServicosEntity servico, AtualizarPlanoRequest request) {
        preencherDadosCadastrais(servico, request.nome(), request.categoria(), request.modalidade(),
                request.frequencia(), request.valor());
    }

    public static PlanoResponse paraResponse(ServicosEntity servico) {
        return new PlanoResponse(
                servico.getIdServico(),
                servico.getNome(),
                servico.getCategoria(),
                servico.getModalidade(),
                servico.getFrequencia(),
                servico.getValor(),
                servico.getStatus()
        );
    }

    private static void preencherDadosCadastrais(ServicosEntity servico, String nome,
                                                  CategoriaServico categoria,
                                                  ModalidadeServico modalidade,
                                                  String frequencia, BigDecimal valor) {
        servico.setNome(nome.trim());
        servico.setCategoria(categoria);
        servico.setModalidade(modalidade);
        servico.setFrequencia(frequencia);
        servico.setValor(valor);
    }
}
