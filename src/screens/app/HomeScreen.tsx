import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { StackScreenProps } from "@react-navigation/stack";

import { Card } from "../../components/ui/Card";
import { AppStackParamList } from "../../navigation/typeNavigation";
import {
  deleteSpecies,
  getMySpecies,
  Species,
} from "../../services/speciesService";
import { supabase } from "../../services/supabase";
import { styles } from "./HomeScreen.styles";

type HomeScreenNavigationProp = StackScreenProps<AppStackParamList, "Home">;

const PAGE_SIZE = 5;
const SEARCH_PLACEHOLDER = "Buscar por especie, pais, provincia o ciudad...";
const SEARCH_PLACEHOLDER_COLOR = "#8AA092";
const LOADING_COLOR = "#1B6B52";

const getSearchableValues = (item: Species) => [
  item.common_name,
  item.scientific_name,
  item.country,
  item.province,
  item.city,
];

const getSpeciesCardBody = (item: Species) =>
  item.description ?? item.scientific_name ?? "Sin descripcion registrada.";

const getEmptyStateCopy = (hasSearch: boolean) => ({
  title: hasSearch
    ? "No se encontraron resultados"
    : "No hay especies registradas",
  description: hasSearch
    ? "Intenta buscar por otro nombre, pais, provincia o ciudad."
    : "Presiona el boton + para registrar una nueva especie.",
});

export const HomeScreen = ({ navigation }: HomeScreenNavigationProp) => {
  const [species, setSpecies] = useState<Species[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [speciesToDelete, setSpeciesToDelete] = useState<Species | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadSpecies = useCallback(async () => {
    try {
      const data = await getMySpecies();
      setSpecies(data);
    } catch (error: any) {
      Alert.alert("Error", error.message ?? "No se pudieron cargar especies.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadSpecies();
    }, [loadSpecies]),
  );

  const normalizedSearch = useMemo(
    () => search.trim().toLowerCase(),
    [search],
  );

  const filteredSpecies = useMemo(() => {
    if (!normalizedSearch) {
      return species;
    }

    return species.filter((item) =>
      getSearchableValues(item).some((value) =>
        (value?.toLowerCase() ?? "").includes(normalizedSearch),
      ),
    );
  }, [normalizedSearch, species]);

  const totalPages = useMemo(
    () => Math.max(1, Math.ceil(filteredSpecies.length / PAGE_SIZE)),
    [filteredSpecies.length],
  );

  const paginatedSpecies = useMemo(() => {
    const startIndex = (currentPage - 1) * PAGE_SIZE;
    return filteredSpecies.slice(startIndex, startIndex + PAGE_SIZE);
  }, [currentPage, filteredSpecies]);

  const hasSearch = normalizedSearch.length > 0;
  const hasSpecies = filteredSpecies.length > 0;
  const emptyState = getEmptyStateCopy(hasSearch);

  useEffect(() => {
    setCurrentPage(1);
  }, [normalizedSearch]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleProfilePress = () => {
    navigation.navigate("Profile");
  };

  const handleCreatePress = () => {
    navigation.navigate("CreateSpecies");
  };

  const handleDetailPress = (item: Species) => {
    navigation.navigate("Detail", { species: item });
  };

  const handleOpenMap = (item: Species) => {
    if (item.latitude === null || item.longitude === null) {
      Alert.alert(
        "Sin ubicacion",
        "Esta especie no tiene latitud y longitud guardadas.",
      );
      return;
    }

    const url = `https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`;
    Linking.openURL(url);
  };

  const handleDeletePress = (item: Species) => {
    setSpeciesToDelete(item);
    setDeleteModalVisible(true);
  };

  const closeDeleteModal = () => {
    setSpeciesToDelete(null);
    setDeleteModalVisible(false);
  };

  const confirmDelete = async () => {
    if (!speciesToDelete) {
      return;
    }

    try {
      setDeleting(true);
      await deleteSpecies(speciesToDelete.id);
      await loadSpecies();
      closeDeleteModal();
      Alert.alert("Eliminado", "La especie fue eliminada correctamente.");
    } catch (error: any) {
      Alert.alert("Error", error.message ?? "No se pudo eliminar la especie.");
    } finally {
      setDeleting(false);
    }
  };

  const goToPreviousPage = () => {
    setCurrentPage((page) => Math.max(1, page - 1));
  };

  const goToNextPage = () => {
    setCurrentPage((page) => Math.min(totalPages, page + 1));
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.headerMain}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>E</Text>
          </View>

          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>Panel principal</Text>
            <Text style={styles.greeting}>EcoScan IA</Text>
            <Text style={styles.email}>
              Gestiona tus especies registradas desde una vista simple, clara y
              ordenada.
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.profileBtn} onPress={handleProfilePress}>
            <Text style={styles.profileText}>Perfil</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
            <Text style={styles.logoutText}>Salir</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.searchSection}>
        <View style={styles.searchHeaderRow}>
          <View style={styles.searchTitleWrap}>
            <Text style={styles.sectionTitle}>Especies registradas</Text>
            <Text style={styles.sectionSubtitle}>
              {filteredSpecies.length} resultado
              {filteredSpecies.length === 1 ? "" : "s"} disponibles
            </Text>
          </View>

          <View style={styles.summaryPill}>
            <Text style={styles.summaryPillText}>
              Pagina {currentPage}/{totalPages}
            </Text>
          </View>
        </View>

        <TextInput
          style={styles.searchInput}
          placeholder={SEARCH_PLACEHOLDER}
          placeholderTextColor={SEARCH_PLACEHOLDER_COLOR}
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />

        {hasSearch && (
          <Text style={styles.resultText}>
            Resultados encontrados: {filteredSpecies.length}
          </Text>
        )}
      </View>

      <View style={styles.listContainer}>
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={LOADING_COLOR} />
            <Text style={styles.loadingText}>Cargando especies...</Text>
          </View>
        ) : (
          <>
            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.list}
              showsVerticalScrollIndicator
            >
              {!hasSpecies ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyTitle}>{emptyState.title}</Text>
                  <Text style={styles.emptyText}>{emptyState.description}</Text>
                </View>
              ) : (
                paginatedSpecies.map((item) => (
                  <Card
                    key={item.id}
                    id={item.id}
                    title={item.common_name ?? "Sin nombre"}
                    body={getSpeciesCardBody(item)}
                    imageUrl={item.image_url}
                    temperature={item.temperature}
                    weather={item.weather}
                    country={item.country}
                    province={item.province}
                    city={item.city}
                    onPress={() => handleDetailPress(item)}
                    onMap={() => handleOpenMap(item)}
                    onEdit={() => handleDetailPress(item)}
                    onDelete={() => handleDeletePress(item)}
                  />
                ))
              )}
            </ScrollView>

            {hasSpecies && (
              <View style={styles.paginationBar}>
                <TouchableOpacity
                  style={[
                    styles.pageButton,
                    currentPage === 1 && styles.pageButtonDisabled,
                  ]}
                  disabled={currentPage === 1}
                  onPress={goToPreviousPage}
                >
                  <Text style={styles.pageButtonText}>Anterior</Text>
                </TouchableOpacity>

                <Text style={styles.pageInfo}>
                  Pagina {currentPage} de {totalPages}
                </Text>

                <TouchableOpacity
                  style={[
                    styles.pageButton,
                    currentPage === totalPages && styles.pageButtonDisabled,
                  ]}
                  disabled={currentPage === totalPages}
                  onPress={goToNextPage}
                >
                  <Text style={styles.pageButtonText}>Siguiente</Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        )}
      </View>

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModal}>
            <Text style={styles.modalIcon}>Eliminar</Text>
            <Text style={styles.modalTitle}>Eliminar especie</Text>

            <Text style={styles.modalText}>
              Seguro que deseas eliminar{" "}
              <Text style={styles.modalStrong}>
                {speciesToDelete?.common_name ?? "esta especie"}
              </Text>
              ?
            </Text>

            <Text style={styles.modalWarning}>
              Esta accion no se puede deshacer.
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={closeDeleteModal}
                disabled={deleting}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteButton}
                onPress={confirmDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.deleteButtonText}>Eliminar</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <TouchableOpacity
        style={styles.floatingButton}
        onPress={handleCreatePress}
        activeOpacity={0.85}
      >
        <Text style={styles.floatingButtonText}>+</Text>
      </TouchableOpacity>
    </View>
  );
};
