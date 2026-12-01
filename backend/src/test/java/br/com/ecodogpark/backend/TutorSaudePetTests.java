package br.com.ecodogpark.backend;

import br.com.ecodogpark.backend.config.JWTUserData;
import br.com.ecodogpark.backend.controller.TutorController;
import br.com.ecodogpark.backend.entity.*;
import br.com.ecodogpark.backend.enums.TipoUsuario;
import br.com.ecodogpark.backend.exception.TutorNaoEncontradoException;
import br.com.ecodogpark.backend.repository.*;
import br.com.ecodogpark.backend.service.TutorService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class TutorSaudePetTests {
    private final UUID idTutor = UUID.randomUUID();
    private final UUID idPet = UUID.randomUUID();
    private PetRepository pets;
    private UsuarioRepository usuarios;
    private VacinasDoPetRepository vacinas;
    private MedicacoesDoPetRepository medicacoes;
    private AlergiasDoPetRepository alergias;
    private TutorService service;
    private UsuariosEntity tutor;
    private PetsEntity pet;

    @BeforeEach
    void preparar() {
        pets = mock(PetRepository.class);
        usuarios = mock(UsuarioRepository.class);
        vacinas = mock(VacinasDoPetRepository.class);
        medicacoes = mock(MedicacoesDoPetRepository.class);
        alergias = mock(AlergiasDoPetRepository.class);
        service = new TutorService(pets, usuarios, medicacoes, mock(MedicacaoDoDiaRepository.class), vacinas, alergias,
                mock(AlergiasRepository.class), mock(VacinasRepository.class),
                mock(MedicacoesRepository.class), mock(PasswordEncoder.class),
                mock(AgendamentoRepository.class), mock(ContratoDiasSemanaRepository.class));
        tutor = new UsuariosEntity();
        tutor.setIdUsuario(idTutor);
        tutor.setTipo(TipoUsuario.TUTOR);
        pet = new PetsEntity();
        pet.setIdPet(idPet);
        pet.setFkUsuario(tutor);
        pet.setNome("Mel");
        pet.setVeterinario("Ana");
        pet.setConvenio(true);
        pet.setFotoUrl("/uploads/pets/foto.png");
        when(usuarios.findById(idTutor)).thenReturn(Optional.of(tutor));
        when(pets.findById(idPet)).thenReturn(Optional.of(pet));
    }

    @Test
    void retornaFichaEVacinasMedicacoesEAlergiasComSeusDetalhes() {
        VacinasEntity vacina = new VacinasEntity();
        vacina.setIdVacinas(1);
        vacina.setNome("V10");
        vacina.setTipo("Polivalente");
        VacinasDoPetEntity vacinaPet = new VacinasDoPetEntity();
        vacinaPet.setVacina(vacina);
        vacinaPet.setDataAplicacao(LocalDate.of(2025, 1, 2));
        vacinaPet.setDataValidade(LocalDate.of(2027, 1, 2));
        when(vacinas.findByPet(pet)).thenReturn(List.of(vacinaPet));

        MedicacoesEntity medicacao = new MedicacoesEntity();
        medicacao.setIdMedicacoes(2L);
        medicacao.setNome("Dipirona");
        medicacao.setTipo("Analgésico");
        MedicacoesDoPetEntity medicacaoPet = new MedicacoesDoPetEntity();
        medicacaoPet.setFkMedicacao(medicacao);
        medicacaoPet.setDosagem("1 comprimido");
        medicacaoPet.setFrequencia("12 horas");
        medicacaoPet.setEmUso(false);
        when(medicacoes.findByFkPet(pet)).thenReturn(List.of(medicacaoPet));

        AlergiasEntity alergia = new AlergiasEntity();
        alergia.setIdAlergias(3);
        alergia.setDescricao("Frango");
        AlergiasDoPetEntity alergiaPet = new AlergiasDoPetEntity();
        alergiaPet.setAlergia(alergia);
        when(alergias.findByPet(pet)).thenReturn(List.of(alergiaPet));

        var resposta = service.buscarDetalhesPet(idTutor, idPet);

        assertEquals(idPet, resposta.idPet());
        assertEquals(idTutor, resposta.idTutor());
        assertEquals("Mel", resposta.nome());
        assertEquals("Ana", resposta.veterinario());
        assertTrue(resposta.convenio());
        assertEquals("/uploads/pets/foto.png", resposta.fotoUrl());
        assertEquals(1, resposta.vacinasDoPet().getFirst().idVacina());
        assertEquals(LocalDate.of(2027, 1, 2), resposta.vacinasDoPet().getFirst().dataValidade());
        assertEquals(2L, resposta.medicacoesDoPet().getFirst().idMedicacao());
        assertEquals("12 horas", resposta.medicacoesDoPet().getFirst().frequencia());
        assertFalse(resposta.medicacoesDoPet().getFirst().emUso());
        assertEquals(3, resposta.alergiasDoPet().getFirst().idAlergia());
        assertEquals("Frango", resposta.alergiasDoPet().getFirst().nome());
    }

    @Test
    void retornaListasVaziasQuandoNaoHaRegistrosDeSaude() {
        var resposta = service.buscarDetalhesPet(idTutor, idPet);
        assertTrue(resposta.vacinasDoPet().isEmpty());
        assertTrue(resposta.medicacoesDoPet().isEmpty());
        assertTrue(resposta.alergiasDoPet().isEmpty());
    }

    @Test
    void rejeitaPetDeOutroTutorAntesDeConsultarSaude() {
        UsuariosEntity outro = new UsuariosEntity();
        outro.setIdUsuario(UUID.randomUUID());
        pet.setFkUsuario(outro);
        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.buscarDetalhesPet(idTutor, idPet));
        assertEquals(HttpStatus.FORBIDDEN, erro.getStatusCode());
        verifyNoInteractions(vacinas, medicacoes, alergias);
    }

    @Test
    void informaTutorOuPetInexistente() {
        when(pets.findById(idPet)).thenReturn(Optional.empty());
        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> service.buscarDetalhesPet(idTutor, idPet));
        assertEquals(HttpStatus.NOT_FOUND, erro.getStatusCode());
        when(usuarios.findById(idTutor)).thenReturn(Optional.empty());
        assertThrows(TutorNaoEncontradoException.class, () -> service.buscarDetalhesPet(idTutor, idPet));
    }

    @Test
    void impedeConsultaEmNomeDeOutroTutorAutenticado() {
        TutorService mockService = mock(TutorService.class);
        TutorController controller = new TutorController(mockService);
        ResponseStatusException erro = assertThrows(ResponseStatusException.class,
                () -> controller.detalhesPet(idTutor, idPet, new JWTUserData(UUID.randomUUID(), "TUTOR")));
        assertEquals(HttpStatus.FORBIDDEN, erro.getStatusCode());
        verifyNoInteractions(mockService);
    }
}
