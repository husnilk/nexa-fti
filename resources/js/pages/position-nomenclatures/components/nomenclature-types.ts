export type NomenclatureResponsibility = {
    id: string;
    position_nomenclature_id: string;
    name: string;
    created_at: string;
};

export type NomenclatureClassification = {
    id: string;
    position_nomenclature_id: string;
    name: string;
    description: string | null;
    created_at: string;
    /** Staff classification histories that record this classification. */
    histories_count?: number;
};

export type PositionNomenclature = {
    id: string;
    name: string;
    grade: number;
    qualification: string | null;
    created_at: string;
    responsibilities_count?: number;
    classifications_count?: number;
    /** Staff classification histories that record one of its classifications. */
    histories_count?: number;
    responsibilities?: NomenclatureResponsibility[];
    classifications?: NomenclatureClassification[];
};
